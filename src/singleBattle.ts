// A battle of its own, with a session just for it. Belongs to the entry point, like battle.ts.
import { canArrange, openArrange } from "./arrange.ts";
import { type BattleFrame, type OpenBattle, openBattle } from "./battle.ts";
import { battleGame } from "./core/battle/fromStory.ts";
import type { BattleState } from "./core/battle/state.ts";
import { type BattleEvent, battleEvents } from "./core/commands.ts";
import type { GameState } from "./core/state.ts";
import { storyText, t } from "./i18n/i18n.ts";
import type { Models } from "./models.ts";
import { localSession } from "./session/local.ts";
import { workerAi } from "./session/workerAi.ts";
import type { BattleDef, StoryPack } from "./story/types.ts";
import type { Opponent } from "./ui/battle/setupScreen.ts";
import { el } from "./ui/el.ts";
import { backLink } from "./ui/practiceScreen.ts";

/** `onDecided`: once, as soon as there is a winner, with all events, while the player still looks at the board. */
export function playBattle(
  story: StoryPack,
  state: GameState,
  frame: BattleFrame,
  onDecided: (battle: BattleState, events: readonly BattleEvent[]) => void = () => {},
  /** The squads stand where they shall: the player is not asked. */
  arranged = false,
): OpenBattle {
  if (arranged || !canArrange(state)) return fight(story, state, frame, onDecided);
  const stage = el("div", { class: "battle-stage" });
  const before = openArrange(story, state, frame, (next) => show(fight(story, next, frame, onDecided)));
  let close = () => {};
  const show = (battle: OpenBattle) => {
    close();
    stage.replaceChildren(battle.element);
    close = battle.start();
  };
  stage.append(before.element);
  return {
    element: stage,
    start() {
      close = before.start();
      return () => close();
    },
  };
}

function fight(
  story: StoryPack,
  state: GameState,
  frame: BattleFrame,
  onDecided: (battle: BattleState, events: readonly BattleEvent[]) => void,
): OpenBattle {
  const ai = workerAi(story);
  const session = localSession({ rules: story, state, ai: ai.choose, onError: frame.onError });
  let decided = false;
  const all: BattleEvent[] = [];
  session.subscribe(({ events, view }) => {
    // Only moves can be taken back, and nobody counts those
    all.push(...battleEvents(events));
    const { battle } = view.state;
    if (decided || !battle?.winner) return;
    decided = true;
    onDecided(battle, all);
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
  const own = {
    ...frame,
    place: def.map,
    title: storyText(story.texts, `battle.${def.id}`),
    back: backLink(story, def),
    done: t("battle.again"),
    onDone: onAgain,
  };
  // The story has put everybody where they belong
  return playBattle(story, state, own, () => {}, true);
}
