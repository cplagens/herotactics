// What a place asks for besides routing everybody, before the battle: whoever knows it brings the right ones.
import { HIGH_GROUND } from "../../core/battle/attack.ts";
import { t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";

/** One line for each thing, none if the place is like any other. */
export function placeInfo({ boards = [] }: StoryPack, place: string): string[] {
  const board = boards.find(({ id }) => id === place);
  return [
    ...(board?.circle ? [t("ladder.circle", { needed: board.circle.points })] : []),
    ...(board?.features.some(({ height }) => height) ? [t("ladder.hills", { percent: HIGH_GROUND })] : []),
  ];
}
