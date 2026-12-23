import type { WorldRecipeDef } from "../../../src/story/types.ts";

// What all drawn maps have in common: guards, how the ground is spread, and where battles take place.

export const wreckers = {
  faction: "drowned",
  squads: ["drowned.wader", "drowned.wader"],
  reward: { gold: 40, salvage: 5 },
};
export const looters = {
  faction: "drowned",
  squads: ["drowned.wader", "drowned.wader", "drowned.netter"],
  reward: { gold: 60, salvage: 5 },
};
export const crew = { faction: "drowned", squads: ["drowned.bosun", "drowned.wader", "drowned.netter"] };
export const pearlers = {
  faction: "drowned",
  squads: ["drowned.bosun", "drowned.wader", "drowned.netter", "drowned.netter"],
  reward: { gold: 60, pearls: 1 },
};
/** Keeps up with whoever comes: a fight worth its name on every day. */
export const holdouts = { ...crew, reward: { gold: 100, salvage: 10, pearls: 2 }, match: 90 };

export const purse = { gold: 150, salvage: 10, water: 12, pearls: 0 };

// From the deepest ground to the highest. `share`: percent of the map
export const layers = [
  { share: 4, height: 0, terrain: ["trench"] },
  { share: 9, height: 0, terrain: ["shallows"] },
  { share: 14, height: 0, terrain: ["silt"] },
  { share: 32, height: 0, terrain: ["salt", "sand", "coral", "sand"] },
  { share: 30, height: 1, terrain: ["salt", "sand", "coral", "salt"] },
  { share: 7, height: 2, terrain: ["reef", "coral"] },
  { share: 4, height: 3, terrain: ["reef"] },
] satisfies WorldRecipeDef["layers"];

export const grounds = {
  salt: "shoals",
  sand: "shoals",
  coral: "shoals",
  reef: "shoals",
  silt: "shoals-flooded",
  shallows: "shoals-flooded",
};
