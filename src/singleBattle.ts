// A battle of its own, with a session just for it. Belongs to the entry point, like battle.ts.
import { type BattleFrame, type OpenBattle, openBattle } from "./battle.ts";
import { battleGame } from "./core/battle/fromStory.ts";
import type { BattleState } from "./core/battle/state.ts";
import type { GameState } from "./core/state.ts";
import { storyText, t } from "./i18n/i18n.ts";
import type { Models } from "./models.ts";
import { localSession } from "./session/local.ts";
import { workerAi } from "./session/workerAi.ts";
import type { BattleDef, StoryPack } from "./story/types.ts";
import type { Opponent } from "./ui/battle/setupScreen.ts";
import { backLink } from "./ui/practiceScreen.ts";

/** `onDecided`: once, as soon as there is a winner, while the player still looks at the board. */
export function playBattle(
  story: StoryPack,
  state: GameState,
  frame: BattleFrame,
  onDecided: (battle: BattleState) => void = () => {},
): OpenBattle {
  const ai = workerAi(story);
  const session = localSession({ rules: story, state, ai: ai.choose, onError: frame.onError });
  let decided = false;
  session.subscribe(({ view }) => {
    const { battle } = view.state;
    if (decided || !battle?.winner) return;
    decided = true;
    onDecided(battle);
  });
  const battle = openBattle(story, session, ai, frame);
  return {
    element: battle.element,
    start() {
      const stop = battle.start();
      return () => {
        session.close();
        ai.close();
        stop();
      };
    },
  };
}

export function openSingle(
  story: StoryPack,
  def: BattleDef,
  opponent: Opponent,
  {
    onAgain,
    ...frame
  }: Pick<BattleFrame, "onError"> & { readonly models: Models | null; readonly onAgain: () => void },
): OpenBattle {
  const together = opponent === "human";
  const state = battleGame(story, def, {
    controllers: { [def.attacker.faction]: "human", [def.defender.faction]: together ? "human" : "ai" },
    difficulty: together ? "normal" : opponent,
    seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 0,
  });
  return playBattle(story, state, {
    ...frame,
    place: def.map,
    title: storyText(story.texts, `battle.${def.id}`),
    back: backLink(story, def),
    done: t("battle.again"),
    onDone: onAgain,
  });
}
