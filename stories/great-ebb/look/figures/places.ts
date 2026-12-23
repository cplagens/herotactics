// Cities and outposts: small scenes on one hex. Each has something in the colour of whoever holds it.
import type { FigureDef, Paint, PartDef, Vec } from "../../../../src/story/figure.ts";
import { BRASS, ball, bone, box, clip, INK, IRON, limb, plate, tube, WOOD } from "./build.ts";

const WALL = "#e8dcc0";
const STONE = "#a9a08c";
const ROOF = "#8a4b32";
const WATER = "#6fb3c4";
const SHELL = "#e6c9b4";
const CORAL = "#d0705e";
const PEARL = "#f7f3ea";
const NACRE = "#8fb6bd";

const place = (parts: readonly PartDef[]): FigureDef => ({
  bones: { root: bone([0, 0, 0]), flag: bone([0, 0, 0], "root") },
  parts,
  clips: { idle: clip({ root: { 0: {}, 100: {} } }, 4000) },
});

/** Whose it is, seen from far away. */
const flag = ([x, y, z]: Vec, high: number): PartDef[] => [
  limb("flag", WOOD, [x, y, z], [x, y, z + high], 0.8, { front: 6 }),
  plate(
    "flag",
    "faction",
    [
      [x, y, z + high],
      [x - 1, y + 12, z + high - 3],
      [x, y, z + high - 8],
    ],
    { front: 6 },
  ),
];

const house = ([x, y]: readonly [number, number], wide: number, high: number, roof: Paint): PartDef[] => [
  box("root", WALL, [x, y, high / 2], [wide, wide, high / 2]),
  tube("root", roof, [x, y, high], [x, y, high + wide * 2.6], [wide * 1.5, 0.3], { front: 2 }),
];

const cityLeague = place([
  // A quay on land: the harbour that the sea has left
  box("root", STONE, [0, 0, 1], [15, 19, 1], { front: -12 }),
  ...house([-7, -10], 4.6, 9, ROOF),
  ...house([5, -9], 4, 7, "faction"),
  ...house([7, 4], 4.2, 7, ROOF),
  // The lighthouse still burns
  tube("root", PEARL, [-6, 7, 2], [-6, 7, 13], [5, 4.4]),
  tube("root", "faction", [-6, 7, 13], [-6, 7, 20], [4.4, 4]),
  tube("root", PEARL, [-6, 7, 20], [-6, 7, 27], [4, 3.6]),
  tube("root", INK, [-6, 7, 27], [-6, 7, 28.5], 5),
  ball("root", BRASS, [-6, 7, 31], 3),
  tube("root", ROOF, [-6, 7, 33], [-6, 7, 38], [4.4, 0.4]),
  ...flag([10, 14, 0], 24),
]);

const cityDeepfolk = place([
  ball("root", WATER, [0, 0, 0.5], [18, 20, 1.2], { front: -14 }),
  // Domes of shell, grown and not built
  ball("root", SHELL, [-5, -7, 4], [9, 8.5, 12]),
  ball("root", NACRE, [6, 5, 3], [7.5, 7.5, 9]),
  ball("root", SHELL, [7, -10, 2], [5, 5, 6]),
  ball("root", INK, [2.6, -6, 3], [2, 2.4, 3.6], { front: 3, bare: true }),
  ball("root", INK, [12.4, 5.5, 2.6], [1.6, 2, 3], { front: 3, bare: true }),
  // The spire holds the light of the deep
  limb("root", CORAL, [-7, 8, 0], [-7, 9, 24], [3, 1.2]),
  limb("root", CORAL, [-7, 8.6, 12], [-7, 15, 19], [1.6, 0.8]),
  limb("root", CORAL, [-7, 8.6, 15], [-7, 3, 22], [1.6, 0.8]),
  ball("root", PEARL, [-7, 9, 28], 4),
  tube("root", "faction", [-5, -7, 13], [-5, -7, 16], [6.4, 3.4], { front: 2 }),
  ...flag([11, 14, 0], 23),
]);

const market = place([
  box("root", WOOD, [7, -9, 2.5], [3, 3, 2.5]),
  box("root", WOOD, [9, -2, 2], [2.4, 2.4, 2]),
  tube("root", WALL, [-2, -3, 0], [-2, -3, 8], [9.5, 9]),
  tube("root", "faction", [-2, -3, 8], [-2, -3, 28], [11.5, 0.5], { front: 2 }),
  tube("root", IRON, [6, 8, 0], [6, 8, 6], 3),
  ...flag([-4, 11, 0], 24),
]);

const wreck = place([
  // The hull lies on its side, half in the ground
  limb("root", WOOD, [0, -17, 3], [0, 14, 2], [3.4, 3]),
  ...[-12, -6, 0, 6].flatMap((y): PartDef[] => [
    limb("root", WOOD, [0, y, 2], [-8, y, 8], [1.8, 1.4]),
    limb("root", WOOD, [-8, y, 8], [-7, y - 0.5, 15], [1.4, 0.8]),
    limb("root", WOOD, [0, y, 2], [8, y, 6], [1.8, 1]),
  ]),
  plate("root", "#74502f", [
    [-8, -14, 8],
    [-8, 7, 8],
    [-3, 9, 4],
    [-3, -16, 4],
  ]),
  limb("root", WOOD, [0, -2, 3], [-4, 2, 25], [1.8, 1]),
  plate(
    "root",
    WALL,
    [
      [-3, 1, 21],
      [2, 11, 14],
      [-1, 0, 10],
    ],
    { front: 3 },
  ),
  ...flag([6, 14, 0], 22),
]);

const spring = place([
  tube("root", STONE, [0, 0, 0], [0, 0, 4.5], [13, 12]),
  ball("root", WATER, [0, 0, 4.5], [10, 10, 1.2], { front: 6 }),
  ball("root", STONE, [-10, -8, 3], [4.5, 4.5, 5]),
  ball("root", STONE, [-12, -1, 4], [4.5, 5, 7]),
  limb("root", WATER, [-8, -2, 9], [-3, -1, 4.5], [1.6, 2.4], { front: 8 }),
  ...flag([4, 15, 0], 23),
]);

const pearlbank = place([
  ball("root", NACRE, [-3, -2, 1.5], [13, 14, 2.4]),
  ball("root", SHELL, [-9, -2, 9], [3.4, 13, 10]),
  ball("root", PEARL, [0, -2, 6], 4.6, { front: 8 }),
  ball("root", PEARL, [6, 6, 2.4], 2.2, { front: 4 }),
  ball("root", PEARL, [7, -8, 2.2], 1.8, { front: 4 }),
  limb("root", CORAL, [-6, 12, 0], [-6, 13, 11], [1.8, 1]),
  limb("root", CORAL, [-6, 12.5, 5], [-6, 17, 9], [1.2, 0.8]),
  ...flag([9, 13, 0], 22),
]);

export const placeFigures: Readonly<Record<string, FigureDef>> = {
  "city.league": cityLeague,
  "city.deepfolk": cityDeepfolk,
  "outpost.market": market,
  "outpost.wreck": wreck,
  "outpost.spring": spring,
  "outpost.pearlbank": pearlbank,
};
