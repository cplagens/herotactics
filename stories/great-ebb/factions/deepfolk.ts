import type { FactionDef, UnitDef } from "../../../src/story/types.ts";

export const deepfolk = { id: "deepfolk" } satisfies FactionDef;

// All of them swim: dry ground costs double, water and silt are a road. That makes flooding a hex worth a turn.
const swimmer = { salt: 2, sand: 2, silt: 1, shallows: 1 };
const floodable = ["salt", "sand", "silt"];

// Each line: tier 1, then tier 2. Values are first guesses until `npm run sim` can measure them.
export const deepfolkUnits = [
  // Strike now, or prepare for what is coming?
  {
    id: "deepfolk.tideguard",
    health: 28,
    attack: 9,
    armour: 3,
    speed: 4,
    moveCosts: swimmer,
    initiative: 7,
    range: 1,
    abilities: [{ use: "shield", range: 0, amount: 6 }],
  },
  {
    id: "deepfolk.shellguard",
    health: 38,
    attack: 11,
    armour: 4,
    speed: 4,
    moveCosts: swimmer,
    initiative: 8,
    range: 1,
    abilities: [{ use: "shield", range: 1, amount: 8 }],
  },
  // Its speed is its ability: whom to flank, and how to get away again?
  {
    id: "deepfolk.eel",
    health: 20,
    attack: 10,
    armour: 1,
    speed: 6,
    moveCosts: swimmer,
    initiative: 13,
    range: 1,
  },
  {
    id: "deepfolk.stormeel",
    health: 27,
    attack: 12,
    armour: 1,
    speed: 6,
    moveCosts: swimmer,
    initiative: 14,
    range: 1,
    abilities: [{ use: "push", distance: 1 }],
  },
  // A road for the others now, or an enemy out of its position?
  {
    id: "deepfolk.singer",
    health: 20,
    attack: 7,
    armour: 1,
    speed: 4,
    moveCosts: swimmer,
    initiative: 10,
    range: 2,
    abilities: [
      { use: "push", distance: 1 },
      { use: "changeTerrain", range: 3, from: floodable, to: "shallows" },
    ],
  },
  {
    id: "deepfolk.tidecaller",
    health: 27,
    attack: 9,
    armour: 1,
    speed: 4,
    moveCosts: swimmer,
    initiative: 11,
    range: 2,
    abilities: [
      { use: "push", distance: 2 },
      { use: "changeTerrain", range: 4, from: floodable, to: "shallows" },
    ],
  },
  // Blocks a gap with much health; poison beats armour, but only with time
  {
    id: "deepfolk.jellyfish",
    health: 26,
    attack: 6,
    armour: 0,
    speed: 4,
    moveCosts: swimmer,
    initiative: 6,
    range: 1,
    abilities: [{ use: "poison", range: 2, amount: 3, turns: 2 }],
  },
  {
    id: "deepfolk.drifter",
    health: 35,
    attack: 8,
    armour: 0,
    speed: 4,
    moveCosts: swimmer,
    initiative: 7,
    range: 1,
    abilities: [{ use: "poison", range: 2, amount: 4, turns: 3 }],
  },
] satisfies UnitDef[];
