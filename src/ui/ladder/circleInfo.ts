// What a place asks for besides routing everybody, before the battle: whoever knows it brings somebody fast.
import { t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";

/** One line, or none if the place is like any other. */
export function circleInfo({ boards = [] }: StoryPack, place: string): string[] {
  const circle = boards.find(({ id }) => id === place)?.circle;
  return circle ? [t("ladder.circle", { needed: circle.points })] : [];
}
