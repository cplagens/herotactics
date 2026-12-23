import type { FactionDef, UnitDef } from "../../../src/story/types.ts";

// The crews of the wrecks. Nobody plays them: they guard what lies on the sea bed.
export const drowned = { id: "drowned", neutral: true } satisfies FactionDef;

// They wade as easily as they walk, but never fast: whoever keeps their distance wins, whoever stands still does not.
const wading = { silt: 1, shallows: 1 };

export const drownedUnits = [
  // Slow and hard to stop: shoot first, or let them come?
  {
    id: "drowned.wader",
    health: 26,
    attack: 8,
    armour: 1,
    speed: 2,
    moveCosts: wading,
    initiative: 5,
    range: 1,
    abilities: [{ use: "pull", range: 2, distance: 1 }],
  },
  // Brackish water in the wounds: who is worth the wait?
  {
    id: "drowned.netter",
    health: 18,
    attack: 7,
    armour: 0,
    speed: 2,
    moveCosts: wading,
    initiative: 7,
    range: 3,
    abilities: [{ use: "poison", range: 2, amount: 3, turns: 2 }],
  },
  // Holds a wreck alone. Go around, or all at once?
  {
    id: "drowned.bosun",
    health: 42,
    attack: 11,
    armour: 3,
    speed: 2,
    moveCosts: wading,
    initiative: 6,
    range: 1,
    abilities: [{ use: "push", distance: 2 }],
  },
] satisfies UnitDef[];
