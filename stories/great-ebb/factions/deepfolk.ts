import type { FactionDef, HeroDef, SpellDef, UnitDef } from "../../../src/story/types.ts";

export const deepfolk = {
  id: "deepfolk",
  income: { gold: 50, salvage: 2, water: 4 },
} satisfies FactionDef;

// All of them swim: dry ground costs double, water and silt are a road. That makes flooding a hex worth a turn.
const swimmer = { salt: 2, sand: 2, silt: 1, shallows: 1 };
const floodable = ["salt", "sand", "silt"];

// Each line: tier 1, then tier 2; tier 3 at the end. Values are first guesses until `npm run sim` can measure them.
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
    cost: { gold: 50 },
    upkeep: { water: 1 },
    evolves: { to: ["deepfolk.shellguard"], experience: 150 },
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
    cost: { gold: 110, pearls: 1 },
    upkeep: { water: 2 },
    evolves: { to: ["deepfolk.reefwall", "deepfolk.breaker"], experience: 250 },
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
    cost: { gold: 60 },
    upkeep: { water: 1 },
    evolves: { to: ["deepfolk.stormeel"], experience: 150 },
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
    cost: { gold: 120, pearls: 1 },
    upkeep: { water: 2 },
    evolves: { to: ["deepfolk.stormcoil", "deepfolk.huntingeel"], experience: 250 },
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
    cost: { gold: 60 },
    upkeep: { water: 1 },
    evolves: { to: ["deepfolk.tidecaller"], experience: 150 },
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
    cost: { gold: 120, pearls: 1 },
    upkeep: { water: 2 },
    evolves: { to: ["deepfolk.maelstrom", "deepfolk.lullaby"], experience: 250 },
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
    cost: { gold: 60 },
    upkeep: { water: 1 },
    evolves: { to: ["deepfolk.drifter"], experience: 150 },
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
    cost: { gold: 120, pearls: 1 },
    upkeep: { water: 2 },
    evolves: { to: ["deepfolk.veil", "deepfolk.bloom"], experience: 250 },
    abilities: [{ use: "poison", range: 2, amount: 4, turns: 3 }],
  },
  // Tier 3: each line forks, and the city decides where to (`extends` in buildings.ts)
  // A wall for the others, or a shove out of the gap?
  {
    id: "deepfolk.reefwall",
    health: 56,
    attack: 12,
    armour: 6,
    speed: 4,
    moveCosts: swimmer,
    initiative: 7,
    range: 1,
    cost: { gold: 230, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [
      { use: "shield", range: 1, amount: 12 },
      { use: "push", distance: 1 },
    ],
  },
  // Opens any line, best along a cliff
  {
    id: "deepfolk.breaker",
    health: 46,
    attack: 17,
    armour: 4,
    speed: 5,
    moveCosts: swimmer,
    initiative: 10,
    range: 1,
    cost: { gold: 230, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "push", distance: 3 }],
  },
  // Into the middle of them, or a single bite and away?
  {
    id: "deepfolk.stormcoil",
    health: 36,
    attack: 14,
    armour: 2,
    speed: 6,
    moveCosts: swimmer,
    initiative: 14,
    range: 1,
    cost: { gold: 250, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "blast", range: 2, radius: 1, attack: 10, reload: 1 }],
  },
  // Nobody at the back is safe from it, and it is safe from nobody there
  {
    id: "deepfolk.huntingeel",
    health: 36,
    attack: 18,
    armour: 1,
    speed: 7,
    moveCosts: swimmer,
    initiative: 16,
    range: 1,
    cost: { gold: 250, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "push", distance: 1 }],
  },
  // Whom to drag into the water it has just called?
  {
    id: "deepfolk.maelstrom",
    health: 36,
    attack: 12,
    armour: 1,
    speed: 4,
    moveCosts: swimmer,
    initiative: 12,
    range: 2,
    cost: { gold: 250, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [
      { use: "pull", range: 4, distance: 2 },
      { use: "changeTerrain", range: 4, from: floodable, to: "shallows" },
    ],
  },
  // Mend a friend from afar, or keep an enemy away from them?
  {
    id: "deepfolk.lullaby",
    health: 36,
    attack: 11,
    armour: 2,
    speed: 4,
    moveCosts: swimmer,
    initiative: 11,
    range: 2,
    cost: { gold: 250, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [
      { use: "heal", range: 3, amount: 12 },
      { use: "push", distance: 2 },
    ],
  },
  // Hide a friend, or wear an enemy down?
  {
    id: "deepfolk.veil",
    health: 48,
    attack: 10,
    armour: 1,
    speed: 4,
    moveCosts: swimmer,
    initiative: 8,
    range: 1,
    cost: { gold: 240, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [
      { use: "shield", range: 2, amount: 10 },
      { use: "poison", range: 2, amount: 4, turns: 3 },
    ],
  },
  // Whom to poison first, now that it reaches them all?
  {
    id: "deepfolk.bloom",
    health: 44,
    attack: 11,
    armour: 0,
    speed: 4,
    moveCosts: swimmer,
    initiative: 8,
    range: 1,
    cost: { gold: 240, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "poison", range: 3, amount: 6, turns: 3 }],
  },
] satisfies UnitDef[];

// Power 4, every spell costs 2: two spells per battle, in any mix.
export const deepfolkSpells = [
  // Breaks open a held gap, or throws someone off a cliff
  { id: "deepfolk.surge", use: "push", cost: 2, range: 3, distance: 3 },
  // Brings a front squad back that the League thought was finished
  { id: "deepfolk.wellspring", use: "heal", cost: 2, range: 3, amount: 16 },
  // Fetches a gunner from behind the pikes
  { id: "deepfolk.undertow", use: "pull", cost: 2, range: 4, distance: 2 },
  // Against armour, and best on the first day of a long battle
  { id: "deepfolk.inkcloud", use: "poison", cost: 2, range: 4, amount: 5, turns: 3 },
] satisfies SpellDef[];

export const deepfolkHeroes = [
  // Fragile and quick in the water: strong at a distance, in trouble once a chain reaches it
  {
    id: "deepfolk.oracle",
    faction: "deepfolk",
    health: 28,
    attack: 10,
    armour: 1,
    speed: 4,
    moveCosts: swimmer,
    initiative: 10,
    range: 3,
    power: 4,
    // Dry ground costs double, but the lowlands are a road: with 12 they were always first (`npm run world`)
    march: 11,
    sight: 4,
    spells: ["deepfolk.surge", "deepfolk.wellspring"],
  },
  // The opposite of the oracle: stands in front and holds what has been taken, but is slow to get there
  {
    id: "deepfolk.kelpwarden",
    faction: "deepfolk",
    cost: { gold: 450, pearls: 1 },
    health: 38,
    attack: 12,
    armour: 4,
    speed: 4,
    moveCosts: swimmer,
    initiative: 8,
    range: 1,
    power: 4,
    march: 10,
    sight: 4,
    spells: ["deepfolk.undertow", "deepfolk.inkcloud"],
  },
] satisfies HeroDef[];
