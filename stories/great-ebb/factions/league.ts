import type { FactionDef, HeroDef, SpellDef, UnitDef } from "../../../src/story/types.ts";

export const league = {
  id: "league",
  income: { gold: 50, salvage: 2, water: 4 },
  // Traders by birth (docs/stories/great-ebb.md §2)
  trade: 50,
} satisfies FactionDef;

// Each line: tier 1, then tier 2. Values are first guesses until `npm run sim` can measure them.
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
    cost: { gold: 50 },
    upkeep: { water: 1 },
    evolves: { to: ["league.pikeman"], experience: 150 },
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
    cost: { gold: 110, pearls: 1 },
    upkeep: { water: 2 },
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
    cost: { gold: 60 },
    upkeep: { water: 1 },
    evolves: { to: ["league.whaler"], experience: 150 },
    abilities: [{ use: "pull", distance: 1 }],
  },
  {
    id: "league.whaler",
    health: 30,
    attack: 10,
    armour: 2,
    speed: 3,
    initiative: 12,
    range: 3,
    cost: { gold: 120, pearls: 1 },
    upkeep: { water: 2 },
    abilities: [{ use: "pull", distance: 2 }],
  },
  // Fire now, or wait until more of them stand together? Helpless against whoever gets close
  {
    id: "league.gunner",
    health: 20,
    attack: 6,
    armour: 1,
    speed: 2,
    initiative: 6,
    range: 1,
    cost: { gold: 70 },
    upkeep: { water: 1 },
    evolves: { to: ["league.cannoneer"], experience: 150 },
    abilities: [{ use: "blast", range: 3, radius: 1, attack: 9, reload: 1 }],
  },
  {
    id: "league.cannoneer",
    health: 28,
    attack: 8,
    armour: 2,
    speed: 2,
    initiative: 7,
    range: 1,
    cost: { gold: 130, pearls: 1 },
    upkeep: { water: 2 },
    abilities: [{ use: "blast", range: 4, radius: 1, attack: 10, reload: 1 }],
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
    cost: { gold: 60 },
    upkeep: { water: 1 },
    evolves: { to: ["league.barber"], experience: 150 },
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
    cost: { gold: 120, pearls: 1 },
    upkeep: { water: 2 },
    abilities: [{ use: "heal", range: 2, amount: 10 }],
  },
] satisfies UnitDef[];

// Power 4, every spell costs 2: two spells per battle, in any mix.
export const leagueSpells = [
  // Brings a singer or an oracle into the reach of everyone, if nobody stands in between
  { id: "league.chain", use: "pull", cost: 2, range: 5, distance: 3 },
  // Whoever holds the gap keeps holding it for a round
  { id: "league.breakwater", use: "shield", cost: 2, range: 3, amount: 14 },
] satisfies SpellDef[];

export const leagueHeroes = [
  // Steady, belongs right behind the dockhands
  {
    id: "league.harbourmaster",
    faction: "league",
    health: 32,
    attack: 11,
    armour: 3,
    speed: 3,
    initiative: 9,
    range: 1,
    power: 4,
    march: 11,
    sight: 4,
    spells: ["league.chain", "league.breakwater"],
  },
] satisfies HeroDef[];
