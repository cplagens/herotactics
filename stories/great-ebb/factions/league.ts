import type { FactionDef, HeroDef, SpellDef, UnitDef } from "../../../src/story/types.ts";

export const league = {
  id: "league",
  income: { gold: 50, salvage: 2, water: 4 },
  // Traders by birth (docs/stories/great-ebb.md §2)
  trade: 50,
} satisfies FactionDef;

// Each line: tier 1, then tier 2; tier 3 at the end. Values are first guesses until `npm run sim` can measure them.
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
    evolves: { to: ["league.wavebreaker", "league.boarder"], experience: 250 },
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
    evolves: { to: ["league.chainthrower", "league.hunter"], experience: 250 },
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
    evolves: { to: ["league.mortar", "league.broadside"], experience: 250 },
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
    evolves: { to: ["league.surgeon", "league.quartermaster"], experience: 250 },
    abilities: [{ use: "heal", range: 2, amount: 10 }],
  },
  // Tier 3: each line forks, and the city decides where to (`extends` in buildings.ts)
  // A wall for the others, or a shove out of the gap?
  {
    id: "league.wavebreaker",
    health: 54,
    attack: 13,
    armour: 6,
    speed: 3,
    initiative: 8,
    range: 1,
    cost: { gold: 230, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [
      { use: "shield", range: 1, amount: 10 },
      { use: "push", distance: 2 },
    ],
  },
  // Goes and gets them: where to, once the grapnel has made a gap?
  {
    id: "league.boarder",
    health: 46,
    attack: 17,
    armour: 3,
    speed: 5,
    initiative: 13,
    range: 1,
    cost: { gold: 230, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "pull", range: 3, distance: 2 }],
  },
  // Takes any line apart from four hexes away, but others have to finish it
  {
    id: "league.chainthrower",
    health: 40,
    attack: 12,
    armour: 3,
    speed: 3,
    initiative: 12,
    range: 3,
    cost: { gold: 240, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "pull", range: 4, distance: 3 }],
  },
  // The longest shot: who must not get another turn?
  {
    id: "league.hunter",
    health: 36,
    attack: 16,
    armour: 2,
    speed: 4,
    initiative: 15,
    range: 4,
    cost: { gold: 250, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "pull", distance: 1 }],
  },
  // Hits everything on the board, if the enemy stands still for it
  {
    id: "league.mortar",
    health: 36,
    attack: 10,
    armour: 2,
    speed: 2,
    initiative: 6,
    range: 1,
    cost: { gold: 260, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "blast", range: 6, radius: 1, attack: 13, reload: 1 }],
  },
  // Every turn a salvo, but from so close that friends stand in it
  {
    id: "league.broadside",
    health: 44,
    attack: 11,
    armour: 4,
    speed: 3,
    initiative: 10,
    range: 1,
    cost: { gold: 260, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "blast", range: 2, radius: 1, attack: 11 }],
  },
  // Undoes a whole turn of the enemy, for one squad
  {
    id: "league.surgeon",
    health: 36,
    attack: 10,
    armour: 2,
    speed: 3,
    initiative: 9,
    range: 1,
    cost: { gold: 240, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [{ use: "heal", range: 2, amount: 16 }],
  },
  // Mend what has happened, or prevent what is coming?
  {
    id: "league.quartermaster",
    health: 42,
    attack: 12,
    armour: 4,
    speed: 3,
    initiative: 9,
    range: 1,
    cost: { gold: 240, pearls: 2 },
    upkeep: { water: 3 },
    abilities: [
      { use: "heal", range: 2, amount: 10 },
      { use: "shield", range: 2, amount: 10 },
    ],
  },
] satisfies UnitDef[];

// Power 4, every spell costs 2: two spells per battle, in any mix.
export const leagueSpells = [
  // Brings a singer or an oracle into the reach of everyone, if nobody stands in between
  { id: "league.chain", use: "pull", cost: 2, range: 5, distance: 3 },
  // Whoever holds the gap keeps holding it for a round
  { id: "league.breakwater", use: "shield", cost: 2, range: 3, amount: 14 },
  // Finds those who hide behind others, and burns friends as well
  { id: "league.flare", use: "blast", cost: 2, range: 5, radius: 1, attack: 9 },
  // The only healing that reaches the front line from the back
  { id: "league.tonic", use: "heal", cost: 2, range: 4, amount: 12 },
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
    // With 11 the Deepfolk were first everywhere, and the better the AI plays, the more that decides (`npm run world`)
    march: 12,
    sight: 4,
    spells: ["league.chain", "league.breakwater"],
  },
  // Sees and travels far, for outposts and wrecks while the harbourmaster is at war. Must not be caught alone
  {
    id: "league.lightkeeper",
    faction: "league",
    cost: { gold: 450, pearls: 1 },
    health: 26,
    attack: 9,
    armour: 1,
    speed: 4,
    initiative: 13,
    range: 3,
    power: 4,
    march: 12,
    sight: 6,
    spells: ["league.flare", "league.tonic"],
  },
] satisfies HeroDef[];
