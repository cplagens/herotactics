import type { ModuleDef } from "../../src/story/types.ts";

// First guesses. The tide calendar: docs/stories/great-ebb.md §4.1
export const modules = [
  {
    module: "terrainCycle",
    first: 12,
    every: 12,
    days: 2,
    height: 0,
    // Height 1 from the fifth spring tide on (day 60), height 2 from the ninth (day 108)
    rise: 4,
    most: 2,
    // The trench is too deep for anyone either way
    to: { salt: "shallows", sand: "shallows", coral: "shallows", reef: "shallows", silt: "shallows" },
    harm: 15,
  },
  // Wrecks that the water has laid bare, and whoever went down with them. They get worse with every spring tide
  {
    module: "neutralSpawns",
    count: 6,
    guarded: 3,
    finds: ["freighter", "strongbox", "bell", "altar", "castaways"],
    faction: "drowned",
    armies: [
      ["drowned.wader", "drowned.wader", "drowned.netter"],
      ["drowned.bosun", "drowned.wader", "drowned.netter"],
      ["drowned.bosun", "drowned.wader", "drowned.wader", "drowned.netter", "drowned.netter"],
      [
        "drowned.bosun",
        "drowned.bosun",
        "drowned.wader",
        "drowned.wader",
        "drowned.netter",
        "drowned.netter",
      ],
    ],
    reward: { gold: 40 },
  },
  // The Tidal Heart: docs/stories/great-ebb.md §4.3
  { module: "ritual", outposts: ["relic"], hold: 3, days: 8 },
] satisfies ModuleDef[];
