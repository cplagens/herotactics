// Puzzles on the screen: remembers which are solved. Belongs to the entry point, like onslaught.ts.
import type { BattleFrame, OpenBattle } from "./battle.ts";
import { battleGame } from "./core/battle/fromStory.ts";
import { storyText, t } from "./i18n/i18n.ts";
import type { Models } from "./models.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { playBattle } from "./singleBattle.ts";
import type { BattleDef, StoryPack } from "./story/types.ts";
import { backLink, puzzlesScreen } from "./ui/practiceScreen.ts";

/** Also here, because a browser may forbid storage. By story and id, such as "arena/last-powder". */
let kept: ReadonlySet<string> | null = null;

function solvedOnes(): ReadonlySet<string> {
  if (kept) return kept;
  try {
    const stored: unknown = JSON.parse(readSetting("puzzles") ?? "[]");
    if (Array.isArray(stored)) return new Set(stored.filter((one) => typeof one === "string"));
  } catch {
    // Nothing is solved yet
  }
  return new Set();
}

export function openPuzzles(story: StoryPack): HTMLElement {
  const solved = solvedOnes();
  const here = story.battles.map(({ id }) => id).filter((id) => solved.has(`${story.id}/${id}`));
  return puzzlesScreen(story, new Set(here));
}

/** `onDone`: back to the list after a victory, otherwise the same one again. */
export function openPuzzle(
  story: StoryPack,
  def: BattleDef,
  {
    onDone,
    onAgain,
    ...frame
  }: Pick<BattleFrame, "onError"> & {
    readonly models: Models | null;
    readonly onDone: () => void;
    readonly onAgain: () => void;
  },
): OpenBattle {
  const { attacker, defender } = def;
  // Neither the level nor the seed matters: the enemies have no turn, and there is no luck
  const state = battleGame(story, def, {
    controllers: { [attacker.faction]: "human", [defender.faction]: "ai" },
    ...{ difficulty: "normal", seed: 0 },
  });
  let won = false;
  return playBattle(
    story,
    state,
    {
      ...frame,
      place: def.map,
      title: storyText(story.texts, `battle.${def.id}`),
      back: backLink(story, def),
      ...{ done: t("puzzles.next"), lost: t("puzzles.again") },
      onDone: () => (won ? onDone() : onAgain()),
    },
    ({ winner }) => {
      won = winner === "attacker";
      if (!won) return;
      kept = new Set([...solvedOnes(), `${story.id}/${def.id}`]);
      writeSetting("puzzles", JSON.stringify([...kept]));
    },
    true,
  );
}
