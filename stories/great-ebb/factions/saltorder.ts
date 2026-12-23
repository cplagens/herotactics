import type { FactionDef, UnitDef } from "../../../src/story/types.ts";

// Monks who guard the dry sea bed against everyone. So far they only fight single battles: cities, heroes and higher
// tiers are still to come.
export const saltorder = { id: "saltorder" } satisfies FactionDef;

// Salt lines decide where the fight takes place. Few squads, slow and expensive, so each has to stand in the right spot.
export const saltorderUnits = [
  // A statue that walks. Which gap is worth it? It will not get to another one in time
  {
    id: "saltorder.pillar",
    health: 34,
    attack: 9,
    armour: 4,
    speed: 2,
    initiative: 4,
    range: 1,
    cost: { gold: 70 },
    upkeep: { water: 1 },
    abilities: [{ use: "push", distance: 1 }],
  },
  // Draws the salt line. Now, to win a round for the slingers, or later, to cut off half of the enemy?
  {
    id: "saltorder.liner",
    health: 26,
    attack: 9,
    armour: 2,
    speed: 3,
    initiative: 9,
    range: 1,
    cost: { gold: 70 },
    upkeep: { water: 1 },
    abilities: [{ use: "barrier", range: 3, spread: 1, rounds: 1, reload: 2 }],
  },
  // Shoot, or dry the water under a swimmer and in front of the next one?
  {
    id: "saltorder.slinger",
    health: 21,
    attack: 9,
    armour: 1,
    speed: 3,
    initiative: 10,
    range: 3,
    cost: { gold: 70 },
    upkeep: { water: 1 },
    abilities: [{ use: "changeTerrain", from: ["shallows", "silt"], to: "salt" }],
  },
  // Protects before the blow instead of healing after it: who will be hit next?
  {
    id: "saltorder.ringer",
    health: 24,
    attack: 7,
    armour: 2,
    speed: 3,
    initiative: 12,
    range: 1,
    cost: { gold: 60 },
    upkeep: { water: 1 },
    abilities: [{ use: "shield", range: 2, amount: 9 }],
  },
] satisfies UnitDef[];
