// A battle that was chosen on its own, with a session just for it. Belongs to the entry point, like battle.ts.
import { openBattle } from "./battle.ts";
import { battleGame } from "./core/battle/fromStory.ts";
import { storyText, t } from "./i18n/i18n.ts";
import { localSession } from "./session/local.ts";
import { workerAi } from "./session/workerAi.ts";
import type { BattleDef, StoryPack } from "./story/types.ts";
import type { Opponent } from "./ui/battle/setupScreen.ts";
import { backLink } from "./ui/practiceScreen.ts";

export function openSingle(
  story: StoryPack,
  def: BattleDef,
  opponent: Opponent,
  { onAgain, onError }: { readonly onAgain: () => void; readonly onError: (error: unknown) => void },
): { readonly element: HTMLElement; readonly start: () => () => void } {
  const together = opponent === "human";
  const ai = workerAi(story);
  const session = localSession({
    rules: story,
    state: battleGame(story, def, {
      controllers: { [def.attacker.faction]: "human", [def.defender.faction]: together ? "human" : "ai" },
      difficulty: together ? "normal" : opponent,
      seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 0,
    }),
    ai: ai.choose,
    onError,
  });
  const battle = openBattle(story, session, ai, {
    title: storyText(story.texts, `battle.${def.id}`),
    back: backLink(story, def),
    done: t("battle.again"),
    onDone: onAgain,
    onError,
  });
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
