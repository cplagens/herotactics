// What a place asks for besides routing everybody, before the battle: whoever knows it brings the right ones.
import { HIGH_GROUND } from "../../core/battle/attack.ts";
import { t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";

/** One line for each thing, none if the place is like any other. */
export function placeInfo({ boards = [], terrain }: StoryPack, place: string): string[] {
  const board = boards.find(({ id }) => id === place);
  const brittle = new Set(terrain.filter(({ gives }) => gives).map(({ id }) => id));
  return [
    ...(board?.circle ? [t("ladder.circle", { needed: board.circle.points })] : []),
    ...(board?.features.some(({ height }) => height) ? [t("ladder.hills", { percent: HIGH_GROUND })] : []),
    ...(board?.features.some((one) => one.terrain && brittle.has(one.terrain)) ? [t("ladder.brittle")] : []),
  ];
}
