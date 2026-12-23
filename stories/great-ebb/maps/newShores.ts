import type { RecipePlace, WorldRecipeDef } from "../../../src/story/types.ts";

// A new map for every game: the same places as on the Three Fords, each about as many days from home for both sides
// (docs/stories/great-ebb.md §4.2). The League begins on high ground, the Deepfolk where it is low and wet.

const wreckers = {
  faction: "drowned",
  squads: ["drowned.wader", "drowned.wader"],
  reward: { gold: 40, salvage: 5 },
};
const looters = {
  faction: "drowned",
  squads: ["drowned.wader", "drowned.wader", "drowned.netter"],
  reward: { gold: 60, salvage: 5 },
};
const crew = { faction: "drowned", squads: ["drowned.bosun", "drowned.wader", "drowned.netter"] };
const pearlers = {
  faction: "drowned",
  squads: ["drowned.bosun", "drowned.wader", "drowned.netter", "drowned.netter"],
  reward: { gold: 60, pearls: 1 },
};
/** Keeps up with whoever comes: a fight worth its name on every day. */
const holdouts = { ...crew, reward: { gold: 100, salvage: 10, pearls: 2 }, match: 90 };

const near = [
  { outpost: "spring", way: [50, 120] },
  { outpost: "wreck", way: [50, 130], guard: wreckers },
  { outpost: "market", way: [80, 180], guard: looters },
  { outpost: "spring", way: [100, 220] },
  { outpost: "wreck", way: [120, 240] },
  { outpost: "pearlbank", way: [140, 260], guard: pearlers },
  { outpost: "market", way: [140, 280], guard: looters },
  { outpost: "relic", way: [140, 280], guard: { ...crew, reward: { gold: 60, salvage: 5 } } },
  { outpost: "relic", way: [160, 300], guard: { ...crew, reward: { gold: 60, salvage: 5 } } },
  { outpost: "pearlbank", way: [160, 300], guard: pearlers },
  { find: "rainpool", way: [50, 150] },
  { find: "beacon", way: [80, 200] },
  { find: "bell", way: [120, 260] },
  { find: "castaways", way: [120, 300] },
] satisfies WorldRecipeDef["near"];

const middle = [
  {
    city: { faction: "drowned", slots: 5 },
    guard: { ...crew, reward: { gold: 100, salvage: 10 }, match: 100 },
  },
  { outpost: "relic", guard: holdouts },
  { outpost: "market", guard: holdouts },
  { outpost: "spring", guard: holdouts },
  { find: "altar", guard: { ...crew, reward: { gold: 40 } } },
  { find: "freighter", guard: { ...crew, reward: { gold: 40 } } },
] satisfies RecipePlace[];

export const newShores = {
  id: "new-shores",
  columns: 40,
  rows: 30,
  purse: { gold: 150, salvage: 10, water: 12, pearls: 0 },
  layouts: [
    [
      [14, 50],
      [86, 50],
    ],
    [
      [18, 22],
      [82, 78],
    ],
    [
      [18, 78],
      [82, 22],
    ],
  ],
  // From the deepest ground to the highest. `share`: percent of the map
  layers: [
    { share: 4, height: 0, terrain: ["trench"] },
    { share: 9, height: 0, terrain: ["shallows"] },
    { share: 14, height: 0, terrain: ["silt"] },
    { share: 32, height: 0, terrain: ["salt", "sand", "coral", "sand"] },
    { share: 30, height: 1, terrain: ["salt", "sand", "coral", "salt"] },
    { share: 7, height: 2, terrain: ["reef", "coral"] },
    { share: 4, height: 3, terrain: ["reef"] },
  ],
  starts: [
    {
      faction: "league",
      ground: "salt",
      height: 1,
      lift: 1000,
      slots: 7,
      buildings: ["league.quay"],
      hero: "league.harbourmaster",
      squads: ["league.dockhand", "league.dockhand", "league.harpooner"],
    },
    {
      faction: "deepfolk",
      ground: "shallows",
      height: 0,
      lift: -900,
      slots: 7,
      buildings: ["deepfolk.guardreef"],
      hero: "deepfolk.oracle",
      squads: ["deepfolk.tideguard", "deepfolk.tideguard", "deepfolk.singer"],
    },
  ],
  near,
  middle,
  grounds: {
    salt: "shoals",
    sand: "shoals",
    coral: "shoals",
    reef: "shoals",
    silt: "shoals-flooded",
    shallows: "shoals-flooded",
  },
} satisfies WorldRecipeDef;
