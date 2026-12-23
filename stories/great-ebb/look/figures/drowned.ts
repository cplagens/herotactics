// The Drowned: crews of the League's ships, long under water. The same figures in the colours of the deep, hung with weed.
import type { FigureDef, Paint, PartDef } from "../../../../src/story/figure.ts";
import type { Colour } from "../../../../src/story/types.ts";
import { limb } from "./build.ts";
import { leagueFigures } from "./league.ts";
import { cityLeague } from "./places.ts";

const DEEP = [116, 146, 128];
const WEED = "#4c6340";

/** Half of its old colour is gone. The signal colour stays, or nobody would know whose squad it is. */
function pale(paint: Paint): Paint {
  if (paint === "faction") return paint;
  const mixed = DEEP.map((deep, index) => {
    const own = Number.parseInt(paint.slice(1 + index * 2, 3 + index * 2), 16);
    return Math.round((own * 45 + deep * 55) / 100)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${mixed.join("")}` as Colour;
}

const weed: readonly PartDef[] = [
  limb("head", WEED, [1, 5.4, 9], [2, 7.4, 0], [1.5, 0.6], { front: 1.5 }),
  limb("head", WEED, [-4, -4, 10], [-6.5, -6, 0], [1.6, 0.6], { front: 1.5 }),
  limb("body", WEED, [4.5, -4, 10], [7, 2, -1], [1.4, 0.8], { front: 1.5 }),
];

/** A town of the League that the crews have taken over. */
const faded = (figure: FigureDef): FigureDef => ({
  ...figure,
  parts: figure.parts.map((part) => ({ ...part, paint: pale(part.paint) })),
});

const drown = (figure: FigureDef): FigureDef => ({
  ...figure,
  parts: [...figure.parts.map((part) => ({ ...part, paint: pale(part.paint) })), ...weed],
});

export const drownedFigures = {
  "city.drowned": faded(cityLeague),
  "unit.drowned.wader": drown(leagueFigures["unit.league.dockhand"]),
  "unit.drowned.netter": drown(leagueFigures["unit.league.harpooner"]),
  "unit.drowned.bosun": drown(leagueFigures["unit.league.pikeman"]),
};
