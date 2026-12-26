// What a place asks for besides routing everybody, before the battle: whoever knows it brings the right ones.
import { HIGH_GROUND, HIGH_RANGE } from "../../core/battle/attack.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";

/** What holds in every battle of a division, or in this one. */
export const lawText = ({ texts }: StoryPack, id: string): string =>
  t("law.now", { name: storyText(texts, `law.${id}`), info: storyText(texts, `law.${id}.info`) });

/** One line for each thing, none if the place is like any other. */
export function placeInfo(
  { boards = [], terrain, texts, obstacles = [] }: StoryPack,
  place: string,
): string[] {
  const board = boards.find(({ id }) => id === place);
  const leading = new Set(terrain.filter(({ leads }) => leads).map(({ id }) => id));
  const brittle = new Set(terrain.filter(({ gives }) => gives).map(({ id }) => id));
  const flowing = new Set(terrain.filter(({ flows }) => flows).map(({ id }) => id));
  const holding = new Set(obstacles.filter(({ captive }) => captive).map(({ id }) => id));
  const loaded = new Set(obstacles.filter(({ fires }) => fires).map(({ id }) => id));
  const spreading = terrain.find(
    ({ id, spreads }) => spreads && board?.features.some((one) => one.terrain === id),
  );
  return [
    ...(board?.circle
      ? [t(board.circle.apart ? "ladder.circles" : "ladder.circle", { needed: board.circle.points })]
      : []),
    ...(board?.captains ? [t("ladder.captains", { shield: board.captains.shield })] : []),
    ...(board?.strikes ? [t("ladder.strikes", { harm: board.strikes.harm })] : []),
    ...(board?.rhythm ? [t("ladder.rhythm", { rounds: board.rhythm.every })] : []),
    ...(spreading?.spreads
      ? [
          t("ladder.spreads", {
            terrain: storyText(texts, `terrain.${spreading.id}`),
            onto: storyText(texts, `terrain.${spreading.spreads.onto}`),
            rounds: spreading.spreads.every,
          }),
        ]
      : []),
    ...(board?.reserves ? [t("ladder.reserves", { round: board.reserves.from })] : []),
    ...(board?.mist ? [t("ladder.mist", { rounds: board.mist.every, hexes: board.mist.sight })] : []),
    ...(board?.wind ? [t("ladder.wind", { rounds: board.wind.every, hexes: board.wind.force })] : []),
    ...(board?.features.some((one) => one.obstacle && holding.has(one.obstacle))
      ? [t("ladder.captives")]
      : []),
    ...(board?.features.some((one) => one.obstacle && loaded.has(one.obstacle)) ? [t("ladder.engines")] : []),
    ...(board?.features.some(({ height }) => height)
      ? [t("ladder.hills", { percent: HIGH_GROUND, hexes: HIGH_RANGE })]
      : []),
    ...(board?.features.some((one) => one.terrain && brittle.has(one.terrain)) ? [t("ladder.brittle")] : []),
    ...(board?.features.some((one) => one.terrain && leading.has(one.terrain)) ? [t("ladder.gates")] : []),
    ...(board?.features.some((one) => one.terrain && flowing.has(one.terrain)) ? [t("ladder.currents")] : []),
  ];
}
