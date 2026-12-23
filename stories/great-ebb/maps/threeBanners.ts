import type { RecipePlace, WorldRecipeDef } from "../../../src/story/types.ts";
import { crew, grounds, holdouts, layers, looters, pearlers, purse, wreckers } from "./drawn.ts";

// Three peoples, a new map for every game (docs/stories/great-ebb.md §4.2). Fewer places for each than on the New Shores:
// there are three to share, and whoever fights one neighbour has the other one behind them. One relic near each of them
// and two in the middle, so nobody can hold three without taking one from somebody.

const near = [
  { outpost: "spring", way: [50, 130] },
  { outpost: "wreck", way: [50, 140], guard: wreckers },
  { outpost: "market", way: [80, 200], guard: looters },
  { outpost: "wreck", way: [100, 240] },
  { outpost: "spring", way: [100, 240] },
  { outpost: "pearlbank", way: [120, 280], guard: pearlers },
  { outpost: "relic", way: [120, 300], guard: { ...crew, reward: { gold: 60, salvage: 5 } } },
  { find: "rainpool", way: [50, 170] },
  { find: "beacon", way: [80, 220] },
  { find: "bell", way: [100, 280] },
  { find: "castaways", way: [100, 300] },
] satisfies WorldRecipeDef["near"];

const middle = [
  {
    city: { faction: "drowned", slots: 5 },
    guard: { ...crew, reward: { gold: 100, salvage: 10 }, match: 100 },
  },
  { outpost: "relic", guard: holdouts },
  { outpost: "relic", guard: holdouts },
  { outpost: "market", guard: holdouts },
  { find: "altar", guard: { ...crew, reward: { gold: 40 } } },
] satisfies RecipePlace[];

export const threeBanners = {
  id: "three-banners",
  columns: 42,
  rows: 34,
  purse,
  // Triangles with sides of about the same length
  layouts: [
    [
      [16, 22],
      [84, 22],
      [50, 86],
    ],
    [
      [16, 78],
      [84, 78],
      [50, 14],
    ],
  ],
  layers,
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
    // The dry Bed itself: neither high nor low
    {
      faction: "saltorder",
      ground: "salt",
      height: 1,
      lift: 200,
      slots: 7,
      buildings: ["saltorder.quarry"],
      hero: "saltorder.abbess",
      squads: ["saltorder.pillar", "saltorder.liner", "saltorder.slinger"],
    },
  ],
  near,
  middle,
  grounds,
} satisfies WorldRecipeDef;
