import type { TerrainDef } from "../../src/story/types.ts";

// First guesses, to be tuned once heroes move
export const terrain = [
  { id: "salt", moveCost: 1 },
  { id: "sand", moveCost: 1 },
  { id: "coral", moveCost: 2, cover: 25 },
  { id: "reef", moveCost: 3 },
  { id: "silt", moveCost: 3 },
  // Not "water": that is the resource
  { id: "shallows", moveCost: 3 },
  { id: "trench", moveCost: null },
] satisfies TerrainDef[];
