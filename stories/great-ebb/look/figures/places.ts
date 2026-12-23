// Cities, outposts and things to find: small scenes on one hex. What can be held shows the colour of its owner.
import type { FigureDef, Paint, PartDef, Vec } from "../../../../src/story/figure.ts";
import {
  BONE,
  BRASS,
  ball,
  bone,
  box,
  clip,
  INK,
  IRON,
  LEATHER,
  limb,
  plate,
  SKIN,
  tube,
  WOOD,
} from "./build.ts";

const WALL = "#e8dcc0";
const STONE = "#a9a08c";
const ROOF = "#8a4b32";
const WATER = "#6fb3c4";
const SHELL = "#e6c9b4";
const CORAL = "#d0705e";
const PEARL = "#f7f3ea";
const NACRE = "#8fb6bd";
const RUST = "#a3583a";
const SAND = "#d8c08f";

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

export const cityLeague = place([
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

const SALT = "#fbf8f0";

// An abbey between pans of salt, white on white
const citySaltorder = place([
  box("root", STONE, [0, 0, 1], [15, 19, 1], { front: -12 }),
  // Pans in the sun, and what is raked together beside them
  ...[-11, -3].map((y) => box("root", WATER, [10, y, 2.2], [3.6, 3.2, 0.3], { front: -4 })),
  tube("root", SALT, [9, 6, 2], [9, 6, 8.4], [4.6, 0.3], { front: 2 }),
  // Nave and apse
  box("root", SALT, [-4, -6, 7], [4.6, 9, 5.4]),
  plate(
    "root",
    "faction",
    [
      [1.4, -15.4, 12],
      [1.4, 3.4, 12],
      [-4, 3.4, 19],
      [-4, -15.4, 19],
    ],
    { front: 2 },
  ),
  plate("root", "faction", [
    [-9.4, -15.4, 12],
    [-9.4, 3.4, 12],
    [-4, 3.4, 19],
    [-4, -15.4, 19],
  ]),
  ...[-12, -6, 0].map((y) => box("root", INK, [0.7, y, 7.4], [0.3, 1.1, 2.6], { front: 3, bare: true })),
  // The bell tower
  box("root", SALT, [-5, 9, 14], [4.4, 4.4, 13]),
  box("root", INK, [-0.4, 9, 21.4], [0.3, 2.6, 3.4], { front: 3, bare: true }),
  tube("root", BRASS, [0.4, 9, 19.6], [0.4, 9, 23], [2, 1.2], { front: 4 }),
  tube("root", "faction", [-5, 9, 27], [-5, 9, 38], [6.6, 0.4], { front: 2 }),
  ...flag([11, 14, 0], 24),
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

// A ring of old stones around a heart that still beats with the tide
const relic = place([
  ball("root", STONE, [0, 0, 1], [14, 15, 3]),
  ...[-13, 13].flatMap((y): PartDef[] => [
    limb("root", STONE, [-7, y, 0], [-6, y * 0.9, 19], [3, 2.2]),
    limb("root", STONE, [6, y * 0.8, 0], [6, y * 0.75, 10], [2.8, 2]),
  ]),
  tube("root", BRASS, [0, 0, 2], [0, 0, 7], [4.4, 3]),
  ball("root", WATER, [0, 0, 13], [5.4, 5.4, 6.4], { front: 6 }),
  ball("root", PEARL, [2, 0, 14], 2.4, { front: 9 }),
  ...flag([10, 10, 0], 23),
]);

// Things to find have no flag: nobody holds them

const rainpool = place([
  // A bent hull plate that holds the rain
  tube("root", IRON, [0, 0, 0], [0, 0, 5], [12, 15]),
  ball("root", WATER, [0, 0, 5], [12.5, 12.5, 1], { front: 6 }),
  limb("root", IRON, [-12, -8, 0], [-9, -10, 15], [2, 1.4]),
  limb("root", IRON, [-12, 6, 0], [-11, 9, 11], [2, 1.2]),
  ball("root", CORAL, [9, 13, 2], [3, 3, 4]),
]);

const beacon = place([
  ball("root", STONE, [0, 0, 1], [13, 14, 4]),
  tube("root", WALL, [0, 0, 3], [0, 0, 14], [6.4, 5.6]),
  tube("root", ROOF, [0, 0, 14], [0, 0, 20], [5.6, 5.2]),
  tube("root", WALL, [0, 0, 20], [0, 0, 26], [5.2, 4.8]),
  tube("root", INK, [0, 0, 26], [0, 0, 28], 6.4),
  // The lens is whole, the roof is not
  ball("root", BRASS, [0, 0, 31.5], 3.4),
  limb("root", IRON, [-4, -4, 28], [-3, -3, 37], 0.8),
  limb("root", IRON, [-4, 4, 28], [-3, 3, 37], 0.8),
  ball("root", INK, [6.4, 0, 6], [1, 2, 3.4], { front: 3, bare: true }),
]);

const castaways = place([
  // A boat, keel up
  ball("root", WOOD, [-3, 0, 3], [8, 16, 9]),
  limb("root", LEATHER, [-3, -15, 8], [-3, 15, 8], 1.4, { front: 4 }),
  limb("root", WOOD, [-8, 8, 6], [-8, 9, 26], 0.9),
  plate("root", WALL, [
    [-8, 9, 26],
    [-7, 17, 22],
    [-8, 9, 16],
  ]),
  ...[-9, 0, 8].flatMap((y): PartDef[] => [
    limb("root", LEATHER, [9, y, 0], [9, y, 5], [3, 2.2], { front: 6 }),
    ball("root", SKIN, [9, y, 8], 2.4, { front: 7 }),
  ]),
]);

const bell = place([
  ball("root", INK, [0, 0, 0.4], [13, 13, 0.8], { front: -8, bare: true }),
  limb("root", WOOD, [-2, -14, 0], [0, 0, 33], [1.8, 1.2]),
  limb("root", WOOD, [-2, 14, 0], [0, 0, 33], [1.8, 1.2]),
  limb("root", WOOD, [-12, 0, 0], [0, 0, 33], [1.8, 1.2]),
  limb("root", IRON, [0, 0, 33], [0, 0, 22], 0.8, { front: 4 }),
  tube("root", BRASS, [0, 0, 6], [0, 0, 17], [8.6, 7], { front: 6 }),
  ball("root", BRASS, [0, 0, 17], [7, 7, 5], { front: 7 }),
  ball("root", WATER, [7.4, 0, 12], [1.4, 2.8, 2.8], { front: 12 }),
]);

const freighter = place([
  // A bow of iron that rises out of the ground
  box("root", IRON, [-2, -4, 6], [7, 13, 6]),
  plate("root", RUST, [
    [5, -17, 0],
    [5, 9, 0],
    [5, 19, 17],
    [5, -17, 12],
  ]),
  box("root", WALL, [-3, -10, 16], [4.4, 4.4, 5]),
  tube("root", RUST, [-3, -2, 11], [-3, -3, 25], [3, 2.8]),
  tube("root", INK, [-3, -3, 25], [-3, -3.2, 27], 3.1),
  box("root", WOOD, [1, 6, 15], [2.6, 2.6, 2.6], { front: 4 }),
  box("root", WOOD, [10, -8, 2], [2.4, 2.4, 2], { front: 6 }),
  limb("root", IRON, [-1, 14, 12], [-1, 15, 28], [1, 0.7]),
]);

const strongbox = place([
  ball("root", SAND, [0, 0, 0.5], [14, 16, 2.4]),
  box("root", LEATHER, [1, 0, 7], [6.4, 10, 5.4]),
  tube("root", LEATHER, [1, -10, 12.4], [1, 10, 12.4], 6.4),
  box("root", IRON, [1, -6, 9], [6.9, 1, 7.6], { front: 3 }),
  box("root", IRON, [1, 6, 9], [6.9, 1, 7.6], { front: 3 }),
  box("root", BRASS, [8, 0, 10], [0.8, 2.4, 2.8], { front: 6 }),
  // Whoever held it last
  limb("root", BONE, [6, -15, 2], [6, -8, 9], [1.4, 1.1], { front: 8 }),
  ball("root", BONE, [3, -16, 4], 3.4, { front: 5 }),
]);

const altar = place([
  tube("root", STONE, [0, 0, 0], [0, 0, 3], [15, 14]),
  box("root", STONE, [1, 0, 7], [5, 9, 4]),
  box("root", NACRE, [1, 0, 11.6], [6, 10, 0.9], { front: 2 }),
  ball("root", SHELL, [2, -5, 13], [3, 3, 1.4], { front: 4 }),
  ball("root", SHELL, [2, 5, 13], [3, 3, 1.4], { front: 4 }),
  ball("root", PEARL, [2, -5, 14.4], 1.7, { front: 6 }),
  ball("root", PEARL, [2, 5, 14.4], 1.7, { front: 6 }),
  limb("root", CORAL, [-8, -11, 2], [-8, -4, 32], [2.8, 1.2]),
  limb("root", CORAL, [-8, 11, 2], [-8, 4, 32], [2.8, 1.2]),
  ball("root", WATER, [-8, 0, 29], 3.4),
]);

export const placeFigures: Readonly<Record<string, FigureDef>> = {
  "city.league": cityLeague,
  "city.deepfolk": cityDeepfolk,
  "city.saltorder": citySaltorder,
  "outpost.market": market,
  "outpost.wreck": wreck,
  "outpost.spring": spring,
  "outpost.pearlbank": pearlbank,
  "outpost.relic": relic,
  "find.rainpool": rainpool,
  "find.beacon": beacon,
  "find.castaways": castaways,
  "find.bell": bell,
  "find.freighter": freighter,
  "find.strongbox": strongbox,
  "find.altar": altar,
};
