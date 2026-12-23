import type { OutpostDef } from "../../src/story/types.ts";

// One for each resource (docs/stories/great-ebb.md §4.2). First guesses: a spring feeds three more squads
export const outposts = [
  { id: "market", income: { gold: 30 } },
  { id: "wreck", income: { salvage: 3 } },
  { id: "spring", income: { water: 3 } },
  { id: "pearlbank", income: { pearls: 1 } },
  // One of five places of the Tidal Heart (docs/stories/great-ebb.md §4.3). Pilgrims pay
  { id: "relic", income: { gold: 15 } },
] satisfies OutpostDef[];
