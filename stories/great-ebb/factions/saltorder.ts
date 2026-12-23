import type { FactionDef, HeroDef, SpellDef, UnitDef } from "../../../src/story/types.ts";

// Monks who guard the dry sea bed against everyone. Tier 3 is still to come.
export const saltorder = {
  id: "saltorder",
  income: { gold: 50, salvage: 2, water: 4 },
} satisfies FactionDef;

// Each line: tier 1, then tier 2. Salt lines decide where the fight takes place. Values measured with `npm run sim -- --tier 1 --sides league,saltorder`:
// with pillars any slower battles against the League do not end. On dry ground the Order beats the Deepfolk and loses to
// the League; every value tried so far moves both together, so what counts is the middle of the two.
export const saltorderUnits = [
  // A statue that walks, and always acts last. Which gap is worth it, before anyone has moved?
  {
    id: "saltorder.pillar",
    health: 34,
    attack: 9,
    armour: 3,
    speed: 3,
    initiative: 4,
    range: 1,
    cost: { gold: 70 },
    upkeep: { water: 1 },
    evolves: { to: ["saltorder.monolith"], experience: 150 },
    abilities: [{ use: "push", distance: 1 }],
  },
  // Two hexes are enough to throw someone back behind the line they have just crossed
  {
    id: "saltorder.monolith",
    health: 45,
    attack: 11,
    armour: 4,
    speed: 3,
    initiative: 4,
    range: 1,
    cost: { gold: 115, pearls: 1 },
    upkeep: { water: 2 },
    abilities: [{ use: "push", distance: 2 }],
  },
  // Draws the salt line and strikes across it with a long rake. Now, to win a round for the slingers, or later, to cut
  // off half of the enemy?
  {
    id: "saltorder.liner",
    health: 26,
    attack: 10,
    armour: 1,
    speed: 3,
    initiative: 9,
    range: 2,
    cost: { gold: 70 },
    upkeep: { water: 1 },
    evolves: { to: ["saltorder.warder"], experience: 150 },
    abilities: [{ use: "barrier", range: 3, spread: 1, rounds: 1, reload: 2 }],
  },
  // Closes five hexes instead of three: the whole ford, or a ring around one of them?
  {
    id: "saltorder.warder",
    health: 35,
    attack: 12,
    armour: 2,
    speed: 3,
    initiative: 10,
    range: 2,
    cost: { gold: 115, pearls: 1 },
    upkeep: { water: 2 },
    abilities: [{ use: "barrier", range: 3, spread: 2, rounds: 1, reload: 2 }],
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
    evolves: { to: ["saltorder.brinecaster"], experience: 150 },
    abilities: [{ use: "changeTerrain", from: ["shallows", "silt"], to: "salt", reload: 1 }],
  },
  // Lye eats through every armour, but only if they live long enough
  {
    id: "saltorder.brinecaster",
    health: 28,
    attack: 10,
    armour: 1,
    speed: 3,
    initiative: 11,
    range: 3,
    cost: { gold: 115, pearls: 1 },
    upkeep: { water: 2 },
    abilities: [
      { use: "changeTerrain", from: ["shallows", "silt"], to: "salt", reload: 1 },
      { use: "poison", amount: 4, turns: 2, reload: 1 },
    ],
  },
  // Protects before the blow instead of healing after it: who will be hit next?
  {
    id: "saltorder.ringer",
    health: 24,
    attack: 7,
    armour: 1,
    speed: 3,
    initiative: 12,
    range: 1,
    cost: { gold: 60 },
    upkeep: { water: 1 },
    evolves: { to: ["saltorder.bellwarden"], experience: 150 },
    abilities: [{ use: "shield", range: 2, amount: 9, reload: 1 }],
  },
  // Reaches the one in front from the second row
  {
    id: "saltorder.bellwarden",
    health: 32,
    attack: 9,
    armour: 2,
    speed: 3,
    initiative: 13,
    range: 1,
    cost: { gold: 115, pearls: 1 },
    upkeep: { water: 2 },
    abilities: [{ use: "shield", range: 3, amount: 13, reload: 1 }],
  },
] satisfies UnitDef[];

export const saltorderSpells = [
  // Shuts the whole width of a ford for a round. Who is on which side of it by then?
  { id: "saltorder.greatline", use: "barrier", cost: 2, range: 4, spread: 2, rounds: 1 },
  // For the one who shoots across the line and whom nobody can reach
  { id: "saltorder.saltwound", use: "poison", cost: 2, range: 5, amount: 5, turns: 3 },
  // Out over the line, and it stays shut behind them
  { id: "saltorder.banish", use: "push", cost: 2, range: 4, distance: 3 },
  // Reaches whoever holds the line, from far behind it
  { id: "saltorder.sermon", use: "shield", cost: 2, range: 4, amount: 12 },
] satisfies SpellDef[];

export const saltorderHeroes = [
  // Walks behind the pillars and decides where the enemy may go. Slow, like everything about the Order
  {
    id: "saltorder.abbess",
    faction: "saltorder",
    health: 36,
    attack: 11,
    armour: 3,
    speed: 3,
    initiative: 11,
    range: 1,
    power: 4,
    march: 11,
    sight: 4,
    spells: ["saltorder.greatline", "saltorder.saltwound"],
  },
  // Has lived on top of a pillar for years and lets it carry him now: sees far, shoots, breaks easily
  {
    id: "saltorder.stylite",
    faction: "saltorder",
    cost: { gold: 450, pearls: 1 },
    health: 26,
    attack: 9,
    armour: 1,
    speed: 3,
    initiative: 12,
    range: 3,
    power: 4,
    march: 12,
    sight: 6,
    spells: ["saltorder.banish", "saltorder.sermon"],
  },
] satisfies HeroDef[];
