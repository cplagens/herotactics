import type { FactionDef, UnitDef } from "../../../src/story/types.ts";

export const league = { id: "league" } satisfies FactionDef;

// Each line: tier 1, then tier 2. Values are first guesses until `npm run sim` can measure them.
// The line of the gunners is missing: it needs area damage and reloading, which the catalogue does not have yet.
export const leagueUnits = [
  // Holds hexes: strike the neighbour, or shove it out of the gap?
  {
    id: "league.dockhand",
    health: 30,
    attack: 10,
    armour: 3,
    speed: 3,
    initiative: 8,
    range: 1,
    abilities: [{ use: "push", distance: 1 }],
  },
  {
    id: "league.pikeman",
    health: 40,
    attack: 12,
    armour: 4,
    speed: 3,
    initiative: 9,
    range: 1,
    abilities: [{ use: "push", distance: 2 }],
  },
  // Damage from afar, or pull someone out of cover, off a cliff or to the pikes?
  {
    id: "league.harpooner",
    health: 22,
    attack: 9,
    armour: 1,
    speed: 3,
    initiative: 11,
    range: 3,
    abilities: [{ use: "pull", distance: 1 }],
  },
  {
    id: "league.whaler",
    health: 30,
    attack: 11,
    armour: 2,
    speed: 3,
    initiative: 12,
    range: 3,
    abilities: [{ use: "pull", distance: 2 }],
  },
  // Who is worth the turn? Has to stand close to the front to help
  {
    id: "league.doctor",
    health: 20,
    attack: 6,
    armour: 1,
    speed: 3,
    initiative: 7,
    range: 1,
    abilities: [{ use: "heal", amount: 8 }],
  },
  {
    id: "league.barber",
    health: 28,
    attack: 8,
    armour: 2,
    speed: 3,
    initiative: 8,
    range: 1,
    abilities: [{ use: "heal", range: 2, amount: 10 }],
  },
] satisfies UnitDef[];
