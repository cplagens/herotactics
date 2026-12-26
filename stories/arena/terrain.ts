import type { ObstacleDef, TerrainDef } from "../../src/story/types.ts";
import { armies } from "./factions/units.ts";

/** Its place in each army. */
const CHAMPION = 4;

// Each kind of ground comes with a slow one that gives a little cover
export const terrain = [
  { id: "grass", moveCost: 1 },
  { id: "mud", moveCost: 2 },
  { id: "flagstone", moveCost: 1 },
  { id: "rubble", moveCost: 2, cover: 25 },
  { id: "ash", moveCost: 1 },
  { id: "cinders", moveCost: 2 },
  { id: "sand", moveCost: 1 },
  { id: "dunes", moveCost: 2, cover: 25 },
  // Slow, because whoever crosses it on foot takes care where to step
  { id: "spikes", moveCost: 2, harm: 8 },
  // Spikes that are down: a lever brings them up, and lets those that are up down
  { id: "grate", moveCost: 1 },
  { id: "snow", moveCost: 1 },
  { id: "drifts", moveCost: 2, cover: 25 },
  // Whoever is shoved onto it slides on, over the edge if there is one
  { id: "ice", moveCost: 1, slippery: true },
  // Dries up as soon as it has helped somebody: whoever comes first, or needs it most?
  { id: "spring", moveCost: 1, mends: { amount: 10, to: "moss" } },
  { id: "moss", moveCost: 1 },
  // On the hills
  { id: "heath", moveCost: 1 },
  { id: "thicket", moveCost: 2, cover: 25 },
  // Takes one place after the other, but only on grass: stone paths stay free, and a fire clears all of it at once
  {
    ...{ id: "brambles", moveCost: 2, harm: 5, spreads: { every: 2, onto: "grass" } },
    burns: { to: "ash", harm: 5, rounds: 1 },
  },
  // Over a chasm, and rotten: they carry whoever ends a turn there once, and the next one falls
  { id: "planks", moveCost: 1, gives: "splinters" },
  { id: "splinters", moveCost: 1, gives: "abyss" },
  // Two kinds, so that everybody sees which belong together
  { id: "moon-gate", moveCost: 1, leads: true },
  { id: "sun-gate", moveCost: 1, leads: true },
  // Four ways, so that a river can wind. Whoever ends a turn in it is taken along: closer to the enemy, or over an edge
  { id: "stream-east", moveCost: 1, flows: { to: 0, distance: 2 } },
  { id: "stream-west", moveCost: 1, flows: { to: 3, distance: 2 } },
  { id: "stream-up", moveCost: 1, flows: { to: 1, distance: 2 } },
  { id: "stream-down", moveCost: 1, flows: { to: 4, distance: 2 } },
  // Where a stone has come down: slow, but whoever crouches in it is harder to hit
  { id: "crater", moveCost: 2, cover: 25 },
  // Where the arena closes in (`closing` in arenas.ts)
  { id: "lava", moveCost: 1, harm: 7 },
  // Only around a leader who is nearly beaten (factions/bosses.ts)
  { id: "webs", moveCost: 3 },
  { id: "graves", moveCost: 1, harm: 5 },
  { id: "abyss", moveCost: null, chasm: true },
] satisfies TerrainDef[];

export const obstacles = [
  { id: "barrel", roll: 4, blast: { radius: 1, attack: 14, burn: { harm: 5, rounds: 1 } } },
  { id: "wall", shelter: 50 },
  // All that is made of wood burns down, and whoever stands beside it has to leave
  { id: "palisade", shelter: 50, burns: { harm: 5, rounds: 1 } },
  { id: "crates", breaks: true, burns: { harm: 5, rounds: 1 } },
  { id: "pillar", shelter: 25 },
  // As much as a blow, and nobody needs to stand on the right side of a chasm for it
  { id: "thorn-post", crash: 9, burns: { harm: 5, rounds: 1 } },
  { id: "spike-lever", lever: ["grate", "spikes"] },
  // Two bolts each, a little more than a blow for everybody in the line. Made of wood: a burning keg takes it from both
  { id: "ballista", fires: { reach: 5, attack: 13, leaves: "ballista-last" }, burns: { harm: 5, rounds: 1 } },
  {
    ...{ id: "ballista-last", burns: { harm: 5, rounds: 1 } },
    fires: { reach: 5, attack: 13, leaves: "ballista-empty" },
  },
  { id: "ballista-empty", burns: { harm: 5, rounds: 1 } },
  // Champions, so that a turn without a blow is worth it, but hurt and only from the next round on
  {
    id: "cage",
    captive: {
      units: Object.fromEntries(
        Object.entries(armies).map(([faction, roles]) => [faction, roles[CHAMPION] ?? ""]),
      ),
      health: 60,
    },
  },
  // Only where the tournament puts them (`treasure` in arenas.ts)
  { id: "chest", loot: { gems: 2 } },
] satisfies ObstacleDef[];
