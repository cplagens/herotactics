// The boards and the tournament. A board is drawn anew for each battle, the same for both sides; here stands what makes
// each place what it is. Nothing lies in the three columns where the armies stand, and kegs keep one more away.
import type { BoardDef, BoonDef, ItemDef, LadderDef } from "../../src/story/types.ts";
import { bosses } from "./factions/bosses.ts";
import { names } from "./factions/names.ts";
import { armies } from "./factions/units.ts";

export const boards = [
  // One against one: a keg within reach of both
  {
    id: "yard",
    ...{ columns: 9, rows: 6, ground: "grass" },
    features: [
      { obstacle: "barrel", count: [1, 1], columns: [4, 4] },
      { obstacle: "crates", count: [1, 2], columns: [3, 4] },
      { terrain: "mud", count: [0, 1], size: [2, 3], columns: [3, 4] },
    ],
  },
  // Chasms in the middle: whoever stands beside one can be pushed in
  {
    id: "brink",
    ...{ columns: 11, rows: 8, ground: "flagstone" },
    features: [
      { terrain: "abyss", count: [1, 2], size: [2, 3], columns: [4, 5] },
      { obstacle: "barrel", count: [1, 1], columns: [4, 5] },
      { obstacle: "crates", count: [0, 1], columns: [3, 5] },
      { terrain: "rubble", count: [0, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Ice around holes: a short shove is enough, if somebody stands on the right side
  {
    id: "lake",
    ...{ columns: 12, rows: 8, ground: "snow" },
    features: [
      { terrain: "abyss", count: [1, 1], size: [1, 2], columns: [4, 5] },
      { terrain: "ice", count: [2, 3], size: [3, 5], columns: [3, 5] },
      { obstacle: "barrel", count: [1, 1], columns: [4, 5] },
      { obstacle: "crates", count: [0, 1], columns: [3, 5] },
      { terrain: "drifts", count: [1, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Walls against shooters, with kegs beside them
  {
    id: "ramparts",
    ...{ columns: 13, rows: 8, ground: "grass" },
    features: [
      { obstacle: "wall", count: [2, 3], size: [2, 2], columns: [3, 5], upright: true },
      { obstacle: "thorn-post", count: [1, 1], columns: [4, 6] },
      { obstacle: "barrel", count: [1, 2], columns: [4, 6] },
      { terrain: "mud", count: [0, 1], size: [2, 4], columns: [4, 6] },
      { terrain: "spikes", count: [1, 2], size: [1, 2], columns: [4, 6] },
      { terrain: "grate", count: [1, 1], size: [2, 3], columns: [4, 6] },
      { obstacle: "spike-lever", count: [1, 1], columns: [3, 5] },
    ],
  },
  // A chasm across the way, and a few places to cross it
  {
    id: "bridges",
    ...{ columns: 14, rows: 10, ground: "flagstone" },
    features: [
      { terrain: "abyss", count: [2, 3], size: [2, 3], columns: [5, 6], upright: true },
      { obstacle: "barrel", count: [1, 2], columns: [4, 6] },
      { obstacle: "crates", count: [0, 1], columns: [3, 5] },
      { terrain: "rubble", count: [0, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Rotten planks over the deep: a good place for a moment. Who has to stand there twice?
  {
    id: "walkways",
    ...{ columns: 15, rows: 10, ground: "flagstone" },
    features: [
      { terrain: "planks", count: [2, 2], size: [3, 4], columns: [5, 7] },
      { terrain: "abyss", count: [1, 1], size: [1, 2], columns: [5, 7] },
      { obstacle: "barrel", count: [1, 1], columns: [4, 6] },
      { obstacle: "crates", count: [1, 2], columns: [3, 5] },
      { terrain: "rubble", count: [0, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Two pairs of gates, each from one half into the other: a short way for oneself, and one to send somebody away
  {
    id: "portals",
    ...{ columns: 14, rows: 10, ground: "flagstone" },
    features: [
      { terrain: "moon-gate", count: [1, 1], columns: [4, 5] },
      { terrain: "sun-gate", count: [1, 1], columns: [5, 6] },
      { terrain: "abyss", count: [1, 2], size: [2, 3], columns: [4, 6] },
      { obstacle: "wall", count: [1, 1], size: [2, 2], columns: [4, 6], upright: true },
      { obstacle: "barrel", count: [1, 1], columns: [4, 6] },
      { terrain: "rubble", count: [0, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Hills in the middle: from above everybody hits harder, but going up takes time, and there is room for few
  {
    id: "heights",
    ...{ columns: 14, rows: 8, ground: "moss" },
    features: [
      { terrain: "heath", height: 1, count: [1, 1], size: [5, 6], columns: [5, 6] },
      { terrain: "heath", height: 1, count: [1, 1], size: [2, 3], columns: [4, 5] },
      { terrain: "abyss", count: [0, 1], size: [1, 2], columns: [4, 6] },
      { obstacle: "barrel", count: [1, 2], columns: [4, 6] },
      { terrain: "thicket", count: [1, 1], size: [2, 2], columns: [3, 5] },
    ],
  },
  // Water that heals, in the middle between both: go there hurt, or keep the others away?
  {
    id: "springs",
    ...{ columns: 14, rows: 10, ground: "moss" },
    features: [
      { terrain: "spring", count: [2, 2], size: [2, 2], columns: [5, 6] },
      { terrain: "thicket", count: [1, 2], size: [2, 3], columns: [3, 6] },
      { obstacle: "wall", count: [1, 1], size: [2, 2], columns: [4, 5], upright: true },
      { obstacle: "barrel", count: [1, 2], columns: [4, 6] },
      { terrain: "abyss", count: [0, 1], size: [1, 2], columns: [4, 6] },
    ],
  },
  // A powder store: one keg sets off the next
  {
    id: "powder",
    ...{ columns: 15, rows: 10, ground: "ash" },
    features: [
      { obstacle: "barrel", count: [2, 3], size: [1, 2], columns: [4, 7] },
      { obstacle: "barrel", count: [1, 1], columns: [6, 7] },
      { obstacle: "crates", count: [3, 4], columns: [3, 7] },
      { obstacle: "palisade", count: [1, 1], size: [2, 2], columns: [3, 5], upright: true },
      { terrain: "cinders", count: [0, 1], size: [2, 4], columns: [4, 7] },
    ],
  },
  // Pillars and slow ground: long ways for fighters
  {
    id: "columns",
    ...{ columns: 16, rows: 10, ground: "sand" },
    features: [
      { obstacle: "wall", count: [1, 1], size: [2, 2], columns: [3, 5], upright: true },
      { obstacle: "pillar", count: [2, 3], columns: [4, 7] },
      { obstacle: "thorn-post", count: [2, 2], columns: [4, 7] },
      { obstacle: "barrel", count: [1, 1], columns: [5, 7] },
      { terrain: "dunes", count: [1, 2], size: [2, 4], columns: [5, 7] },
      { terrain: "spikes", count: [2, 2], size: [1, 3], columns: [4, 7] },
      { terrain: "grate", count: [1, 2], size: [2, 3], columns: [4, 7] },
      { obstacle: "spike-lever", count: [1, 1], columns: [3, 6] },
    ],
  },
  // A river that takes along whoever stays in it: a fast way for oneself, and a shove that goes on by itself
  {
    id: "rapids",
    ...{ columns: 15, rows: 10, ground: "moss" },
    features: [
      {
        terrain: "stream-up",
        turned: "stream-down",
        count: [2, 2],
        size: [3, 5],
        columns: [5, 7],
        upright: true,
      },
      { terrain: "stream-east", turned: "stream-west", count: [1, 1], size: [3, 4], columns: [4, 6] },
      { terrain: "abyss", count: [1, 2], size: [1, 2], columns: [5, 7] },
      { obstacle: "thorn-post", count: [1, 2], columns: [4, 7] },
      { obstacle: "barrel", count: [1, 1], columns: [4, 6] },
      { terrain: "thicket", count: [0, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Not about routing everybody: whoever has more in the circle of stones when a round ends gets a point
  {
    id: "stone-circle",
    ...{ columns: 14, rows: 10, ground: "grass" },
    circle: { points: 4 },
    features: [
      { obstacle: "pillar", count: [2, 3], columns: [4, 6] },
      { terrain: "rubble", count: [1, 2], size: [2, 3], columns: [3, 6] },
      { obstacle: "barrel", count: [1, 2], columns: [4, 6] },
      { obstacle: "crates", count: [0, 1], columns: [3, 5] },
    ],
  },
  // Three places to hold, and never enough squads for all of them: two are enough
  {
    id: "altars",
    ...{ columns: 14, rows: 10, ground: "flagstone" },
    circle: { points: 4, apart: true },
    features: [
      { obstacle: "pillar", count: [1, 2], columns: [3, 6] },
      { obstacle: "wall", count: [1, 1], size: [2, 2], columns: [3, 4], upright: true },
      { obstacle: "barrel", count: [1, 1], columns: [3, 5] },
      { terrain: "rubble", count: [1, 2], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Stones from the sky: every round other hexes to get away from, or to push somebody onto
  {
    id: "starfall",
    ...{ columns: 14, rows: 10, ground: "ash" },
    strikes: { from: 2, until: 12, count: [2, 3], size: [2, 4], harm: 10, to: "crater" },
    features: [
      { obstacle: "pillar", count: [1, 2], columns: [4, 6] },
      { obstacle: "wall", count: [1, 1], size: [2, 2], columns: [4, 5], upright: true },
      { obstacle: "barrel", count: [1, 1], columns: [4, 6] },
      { terrain: "cinders", count: [1, 2], size: [2, 3], columns: [3, 6] },
      { terrain: "abyss", count: [0, 1], size: [1, 2], columns: [5, 6] },
    ],
  },
  // Two captains, and whoever loses theirs loses the battle: guard one, or hunt the other?
  {
    id: "throne-court",
    ...{ columns: 14, rows: 10, ground: "flagstone" },
    captains: { shield: 36 },
    features: [
      { obstacle: "wall", count: [2, 2], size: [2, 2], columns: [3, 5], upright: true },
      { obstacle: "pillar", count: [1, 2], columns: [4, 6] },
      { obstacle: "barrel", count: [1, 2], columns: [4, 6] },
      { terrain: "abyss", count: [1, 1], size: [1, 2], columns: [5, 6] },
      { terrain: "rubble", count: [0, 1], size: [2, 3], columns: [4, 6] },
    ],
  },
  // Spikes that rise and sink by themselves, in turn with others: whoever counts along knows where to shove somebody next
  {
    id: "clockwork",
    ...{ columns: 14, rows: 10, ground: "flagstone" },
    rhythm: { every: 2, swap: ["grate", "spikes"] },
    features: [
      { terrain: "grate", count: [2, 2], size: [3, 4], columns: [4, 6] },
      { terrain: "spikes", count: [2, 2], size: [2, 3], columns: [4, 6] },
      { obstacle: "pillar", count: [1, 2], columns: [4, 6] },
      { obstacle: "barrel", count: [1, 1], columns: [4, 6] },
    ],
  },
  // Water that carries somebody onto ice, and the ice carries on: a small shove can be a long journey
  {
    id: "ice-river",
    ...{ columns: 14, rows: 10, ground: "snow" },
    features: [
      {
        terrain: "stream-up",
        turned: "stream-down",
        count: [2, 2],
        size: [2, 4],
        columns: [5, 6],
        upright: true,
      },
      { terrain: "ice", count: [2, 3], size: [3, 5], columns: [3, 6] },
      { terrain: "abyss", count: [1, 1], size: [1, 2], columns: [4, 6] },
      { obstacle: "thorn-post", count: [0, 1], columns: [4, 6] },
      { obstacle: "crates", count: [1, 1], columns: [3, 5] },
      { terrain: "drifts", count: [0, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Gusts over a bare ridge, up and down across the way to the enemy: a wall is worth as much as a turn
  {
    id: "storm-ridge",
    ...{ columns: 14, rows: 10, ground: "heath" },
    wind: { every: 2, force: 2, blows: [1, 4, 2, 5] },
    features: [
      { terrain: "abyss", count: [1, 2], size: [2, 3], columns: [4, 6] },
      { obstacle: "wall", count: [1, 2], size: [2, 2], columns: [3, 5] },
      { obstacle: "pillar", count: [1, 2], columns: [4, 6] },
      { obstacle: "thorn-post", count: [1, 1], columns: [4, 6] },
      { terrain: "thicket", count: [0, 1], size: [2, 3], columns: [3, 5] },
    ],
  },
  // The fastest third of each side comes later, between the two armies: strike before they are there, or wait for the own ones?
  {
    id: "crossroads",
    ...{ columns: 14, rows: 10, ground: "sand" },
    reserves: { from: 3, part: 3 },
    features: [
      { obstacle: "wall", count: [1, 2], size: [2, 2], columns: [3, 5], upright: true },
      { terrain: "moss", height: 1, count: [0, 1], size: [2, 4], columns: [4, 6] },
      { terrain: "abyss", count: [0, 1], size: [1, 2], columns: [4, 6] },
      { obstacle: "barrel", count: [1, 2], columns: [4, 6] },
      { terrain: "dunes", count: [1, 2], size: [2, 3], columns: [3, 6] },
    ],
  },
  // Cages in the middle, as far from both: whoever opens one has one fighter more, and has not struck in that turn
  {
    id: "dungeon",
    ...{ columns: 14, rows: 10, ground: "flagstone" },
    features: [
      { obstacle: "cage", count: [1, 1], columns: [6, 6] },
      { obstacle: "wall", count: [1, 2], size: [2, 2], columns: [3, 5], upright: true },
      { obstacle: "thorn-post", count: [0, 1], columns: [4, 6] },
      { terrain: "abyss", count: [1, 1], size: [1, 2], columns: [4, 6] },
      { terrain: "rubble", count: [1, 2], size: [2, 3], columns: [3, 5] },
    ],
  },
  // Engines between the armies that shoot away from whoever stands behind them: who has whom in a line, and who comes from behind?
  {
    id: "arsenal",
    ...{ columns: 14, rows: 10, ground: "flagstone" },
    features: [
      { obstacle: "ballista", count: [2, 2], columns: [4, 6] },
      { obstacle: "wall", count: [1, 1], size: [2, 2], columns: [3, 5], upright: true },
      { obstacle: "barrel", count: [1, 1], columns: [4, 6] },
      { obstacle: "crates", count: [0, 1], columns: [3, 5] },
      { terrain: "rubble", count: [1, 2], size: [2, 3], columns: [3, 6] },
    ],
  },
  // Brambles that grow over the grass: where will there still be a place to stand, and who burns them down at the right moment?
  {
    id: "garden",
    ...{ columns: 14, rows: 10, ground: "grass" },
    features: [
      { terrain: "flagstone", count: [2, 2], size: [5, 7], columns: [3, 6] },
      { terrain: "brambles", count: [2, 2], size: [1, 2], columns: [4, 6] },
      { obstacle: "barrel", count: [2, 2], columns: [4, 6] },
      { obstacle: "pillar", count: [0, 1], columns: [4, 6] },
      { obstacle: "wall", count: [1, 1], size: [2, 2], columns: [3, 5], upright: true },
    ],
  },
  // Two rounds of clear air, then two in which nobody shoots further than two hexes: get close under its cover, or hold out
  {
    id: "moor",
    ...{ columns: 14, rows: 10, ground: "moss" },
    mist: { every: 2, sight: 2 },
    features: [
      { terrain: "mud", count: [2, 2], size: [2, 4], columns: [4, 6] },
      { terrain: "thicket", count: [1, 2], size: [2, 3], columns: [3, 6] },
      { terrain: "abyss", count: [0, 1], size: [1, 2], columns: [4, 6] },
      { obstacle: "palisade", count: [1, 1], size: [2, 2], columns: [3, 5], upright: true },
      { obstacle: "barrel", count: [1, 1], columns: [4, 6] },
    ],
  },
  // Everything at once
  {
    id: "coliseum",
    ...{ columns: 17, rows: 10, ground: "sand" },
    features: [
      { terrain: "abyss", count: [2, 2], size: [2, 3], columns: [6, 8] },
      { obstacle: "wall", count: [2, 2], size: [2, 2], columns: [4, 6], upright: true },
      { obstacle: "thorn-post", count: [1, 2], columns: [4, 7] },
      { obstacle: "barrel", count: [2, 2], columns: [5, 7] },
      { terrain: "dunes", count: [1, 1], size: [2, 3], columns: [5, 7] },
      { terrain: "spikes", count: [1, 2], size: [2, 2], columns: [5, 8] },
      { terrain: "grate", count: [1, 2], size: [2, 3], columns: [5, 8] },
      { obstacle: "spike-lever", count: [1, 1], columns: [4, 7] },
    ],
  },
] satisfies BoardDef[];

const [FIGHTER, SHOOTER, GUARD, CASTER, CHAMPION] = [0, 1, 2, 3, 4];
// Unlocked by victories. The enemies show them earlier, so that everybody knows what to look forward to
const [SKIRMISHER, SPECIALIST, FAR_SHOOTER, COLOSSUS] = [5, 6, 7, 8];
const foes = (rank: number, ...roles: readonly number[]) => roles.map((role) => ({ role, rank }));

const gems = (count: number) => ({ gems: count });
/** Only leaders bring them, so what they buy is worth a harder battle. */
const seals = (count: number) => ({ seals: count });

/** One piece each. Every one asks who needs it most, and two of them take something as well. */
export const items = [
  { id: "blade", cost: gems(2), attack: 3 },
  { id: "mail", cost: gems(2), armour: 2, initiative: -2 },
  { id: "boots", cost: gems(2), speed: 1, initiative: 3 },
  { id: "heartstone", cost: gems(3), health: 12 },
  { id: "warmask", cost: gems(3), attack: 6, armour: -2 },
  { id: "lens", cost: gems(3), range: 1, far: true },
  // For seals: each lets anybody do what otherwise only some kinds can
  { id: "hookchain", cost: seals(1), ability: { use: "pull", range: 3, distance: 2, reload: 2 } },
  { id: "jaws", cost: seals(1), ability: { use: "trap", range: 1, harm: 10, reload: 2 } },
  { id: "runestone", cost: seals(1), ability: { use: "shield", range: 3, amount: 10, reload: 2 } },
  { id: "phoenix", cost: seals(1), ability: { use: "heal", range: 0, amount: 16, reload: 3 } },
  {
    ...{ id: "emberheart", cost: seals(2) },
    ability: { use: "blast", range: 3, radius: 1, attack: 11, reload: 3, burn: { harm: 4, rounds: 1 } },
  },
  { id: "crown", cost: seals(2), health: 15, attack: 4, armour: 1 },
] satisfies ItemDef[];

/** After each wave of the onslaught three of them, for one to be chosen: mend what is there, or become stronger? */
export const boons = [
  { id: "aegis", use: "shield", amount: 12 },
  { id: "feast", use: "heal", percent: 60 },
  { id: "second-life", use: "revive", percent: 60 },
  { id: "war-horn", use: "orders", count: 1 },
  { id: "gift-blade", use: "item", item: "blade" },
  { id: "gift-boots", use: "item", item: "boots" },
  { id: "gift-heartstone", use: "item", item: "heartstone" },
  { id: "gift-runestone", use: "item", item: "runestone" },
  { id: "gift-emberheart", use: "item", item: "emberheart" },
] satisfies BoonDef[];

export const ladder = {
  id: "tournament",
  experience: { victory: 45, defeat: 20 },
  limit: 10,
  // Enough for a fighter
  start: gems(3),
  consolation: gems(2),
  refund: 50,
  merge: { role: COLOSSUS, from: 2, to: 3, cost: gems(3) },
  challenges: [
    { id: "even-match", raised: 0, reward: 100 },
    { id: "long-odds", raised: 40, reward: 150 },
  ],
  armies,
  bosses: Object.fromEntries(Object.entries(bosses).map(([faction, { id }]) => [faction, id])),
  names,
  // The last one only in a second tournament
  unlocks: [
    { role: SKIRMISHER, wins: 2, from: 3 },
    { role: SPECIALIST, wins: 5, from: 4 },
    { role: FAR_SHOOTER, wins: 9, from: 6 },
    { role: COLOSSUS, wins: 14, from: 8 },
  ],
  gear: [
    { item: "blade", from: 3 },
    { item: "mail", from: 3 },
    { item: "boots", from: 4 },
    { item: "heartstone", from: 5 },
    { item: "warmask", from: 6 },
    { item: "lens", from: 7 },
    // From the battle against the first leader on, so that everybody sees what the seals are for
    ...["hookchain", "jaws", "runestone", "phoenix", "emberheart", "crown"].map((item) => ({
      item,
      from: 6,
    })),
  ],
  // Most battles are decided by then, and for the others there is no hiding in a corner
  closing: { from: 10, to: "lava" },
  // In the middle, as far from both: whoever opens one does not strike in that turn. Not in the first battles, where one
  // fighter more or less decides
  treasure: { from: 3, chance: 50, features: [{ obstacle: "chest", count: [1, 1], columns: [4, 6] }] },
  // One for each league. What it puts on the ground comes on top of what the place has itself
  laws: [
    { id: "frost", features: [{ terrain: "ice", count: [2, 3], size: [3, 5], columns: [3, 6] }] },
    { id: "gunpowder", features: [{ obstacle: "barrel", count: [3, 4], size: [1, 2], columns: [4, 7] }] },
    { id: "iron-skin", shield: 8 },
    { id: "narrowing", closing: { from: 7, to: "lava" } },
    { id: "thorns", features: [{ terrain: "spikes", count: [3, 4], size: [1, 3], columns: [3, 7] }] },
    { id: "wells", features: [{ terrain: "spring", count: [2, 3], size: [1, 2], columns: [3, 7] }] },
    { id: "rot", features: [{ terrain: "planks", count: [2, 2], size: [2, 4], columns: [4, 7] }] },
    {
      id: "flood",
      features: [
        { terrain: "stream-east", turned: "stream-west", count: [1, 2], size: [2, 4], columns: [3, 6] },
        {
          terrain: "stream-up",
          turned: "stream-down",
          count: [1, 1],
          size: [2, 4],
          columns: [4, 7],
          upright: true,
        },
      ],
    },
    // On top of the usual chests, for whoever wins
    { id: "gold-rush", features: [{ obstacle: "chest", count: [1, 2], columns: [4, 6] }] },
    { id: "war-cries", orders: 1 },
    // Whoever can heal is worth more, and no first blow is too weak
    { id: "weariness", wounds: 25 },
    // Two turns in which only blades, bows and feet count: get into the right place meanwhile
    { id: "hush", silence: 2 },
    {
      id: "palisades",
      features: [
        { obstacle: "palisade", count: [1, 1], size: [2, 2], columns: [3, 5], upright: true },
        { obstacle: "thorn-post", count: [1, 2], columns: [4, 6] },
      ],
    },
    // Up and down, as on the windy ridge, but weaker and less often
    { id: "gale", wind: { every: 3, force: 1, blows: [1, 4, 2, 5] } },
    { id: "late-riders", reserves: { from: 3, part: 4 } },
    {
      id: "hill-country",
      features: [{ terrain: "heath", height: 1, count: [2, 3], size: [2, 4], columns: [3, 7] }],
    },
    // Two rounds for the archers, then two for everybody else
    { id: "fog", mist: { every: 2, sight: 2 } },
    { id: "prisoners", features: [{ obstacle: "cage", count: [1, 1], columns: [5, 6] }] },
    // Something to pull everywhere, and enough to stand on at the wrong moment
    {
      id: "machinery",
      features: [
        { terrain: "grate", count: [2, 3], size: [2, 3], columns: [4, 7] },
        { obstacle: "spike-lever", count: [1, 1], columns: [3, 6] },
      ],
    },
    // One ballista for each army, wherever they fight
    { id: "siege", features: [{ obstacle: "ballista", count: [1, 1], columns: [4, 6] }] },
    // The throne court everywhere: no army is so large that it could do without its best one
    { id: "crowned-heads", captains: { shield: 36 } },
    // The clockwork everywhere
    {
      ...{ id: "drumbeat", rhythm: { every: 2, swap: ["grate", "spikes"] } },
      features: [
        { terrain: "grate", count: [1, 2], size: [2, 3], columns: [4, 7] },
        { terrain: "spikes", count: [1, 2], size: [2, 3], columns: [4, 7] },
      ],
    },
    {
      id: "falling-stars",
      strikes: { from: 2, until: 12, count: [1, 2], size: [1, 3], harm: 8, to: "crater" },
    },
  ],
  // The laws once more, each for a single battle. After the first ones, in which the board is new enough
  twists: { from: 4, chance: 35 },
  // Whoever sees the plan can bring the right ones. The first roles get the highest ranks
  doctrines: {
    ...{ from: 5, chance: 60 },
    kinds: [
      { id: "volley", roles: [SHOOTER, GUARD, FAR_SHOOTER, SHOOTER, GUARD, SHOOTER, CASTER] },
      { id: "phalanx", roles: [GUARD, CHAMPION, CASTER, GUARD, FIGHTER, GUARD, SHOOTER] },
      { id: "hunt", roles: [SKIRMISHER, CHAMPION, FIGHTER, SKIRMISHER, FIGHTER, SKIRMISHER, SHOOTER] },
      { id: "coven", roles: [CASTER, SPECIALIST, GUARD, CASTER, FIGHTER, SPECIALIST, GUARD] },
      { id: "giants", roles: [COLOSSUS, FIGHTER, SHOOTER, COLOSSUS, SPECIALIST, FIGHTER, SHOOTER] },
      { id: "storm", roles: [CHAMPION, FIGHTER, CHAMPION, CASTER, FIGHTER, CHAMPION, GUARD] },
      // Two that bring what they need: it lies there for both sides
      {
        id: "sappers",
        roles: [SPECIALIST, SKIRMISHER, FIGHTER, SHOOTER, SPECIALIST, GUARD, SKIRMISHER],
        features: [{ obstacle: "barrel", count: [2, 2], columns: [4, 6] }],
      },
      {
        id: "fortress",
        roles: [GUARD, SHOOTER, FAR_SHOOTER, GUARD, CASTER, FIGHTER, GUARD],
        features: [{ obstacle: "wall", count: [1, 1], size: [2, 2], columns: [3, 4], upright: true }],
      },
      {
        id: "trappers",
        roles: [CHAMPION, SPECIALIST, SKIRMISHER, GUARD, CHAMPION, SHOOTER, SKIRMISHER],
        features: [{ terrain: "spikes", count: [2, 2], size: [2, 3], columns: [4, 6] }],
      },
      // From up there they shoot further. The hills are there for both sides
      {
        id: "lookout",
        roles: [SHOOTER, GUARD, FAR_SHOOTER, FIGHTER, SHOOTER, GUARD, SKIRMISHER],
        features: [{ terrain: "heath", height: 1, count: [1, 2], size: [3, 4], columns: [4, 6] }],
      },
      // Two that want something else besides the victory, and leave it to whoever is faster
      {
        id: "raiders",
        roles: [SKIRMISHER, FIGHTER, SHOOTER, SKIRMISHER, CASTER, FIGHTER, CHAMPION],
        features: [{ obstacle: "chest", count: [1, 1], columns: [4, 6] }],
      },
      {
        id: "jailers",
        roles: [GUARD, CASTER, SPECIALIST, FIGHTER, GUARD, SHOOTER, CASTER],
        features: [{ obstacle: "cage", count: [1, 1], columns: [5, 6] }],
      },
      {
        id: "besiegers",
        roles: [SHOOTER, GUARD, SPECIALIST, FIGHTER, GUARD, FAR_SHOOTER, SKIRMISHER],
        features: [{ obstacle: "ballista", count: [1, 1], columns: [4, 6] }],
      },
      // Over grass they grow, anywhere else they only lie there
      {
        id: "thornkeepers",
        roles: [CASTER, GUARD, SHOOTER, SPECIALIST, FIGHTER, GUARD, SKIRMISHER],
        features: [{ terrain: "brambles", count: [2, 2], size: [2, 3], columns: [4, 6] }],
      },
      // Whatever somebody has built up, now they have to find its weakness
      { id: "mirror", roles: [FIGHTER, SHOOTER, GUARD, CASTER, CHAMPION], mirror: true },
      // Two that come with more or with fewer than usual
      {
        id: "swarm",
        roles: [FIGHTER, SKIRMISHER, SHOOTER, FIGHTER, CASTER, SKIRMISHER, GUARD],
        trade: "numbers",
      },
      {
        id: "veterans",
        roles: [CHAMPION, GUARD, SHOOTER, FIGHTER, CASTER, CHAMPION, GUARD],
        trade: "ranks",
      },
    ],
  },
  // The same roles for both sides. Here everything is there from the start, also the leaders: nothing can be won
  free: [
    { id: "skirmish", squads: foes(1, FIGHTER, SHOOTER, GUARD) },
    { id: "fray", squads: foes(2, FIGHTER, SKIRMISHER, SHOOTER, GUARD, CASTER, CHAMPION) },
    { id: "with-leaders", squads: foes(2, FIGHTER, SHOOTER, GUARD, CASTER), boss: true },
    {
      id: "great-battle",
      squads: [
        ...foes(3, FIGHTER, SHOOTER, CASTER, COLOSSUS),
        ...foes(2, SKIRMISHER, GUARD, CHAMPION, SPECIALIST, FAR_SHOOTER),
      ],
    },
  ],
  // Between a fray (46) and a great battle (105): ten beginners cost about half of it, four masters all
  custom: {
    ...{ id: "own-army", budget: gems(60) },
    squads: foes(2, FIGHTER, SKIRMISHER, SHOOTER, GUARD, CASTER, CHAMPION),
  },
  // For the 60 gems of one's own army. Both edges must have room when a wave comes while the last one still stands
  onslaught: {
    ...{ waves: 8, every: 6, rest: 16, first: gems(12), more: gems(4), boss: 8, boons: 3 },
    places: ["ramparts", "springs", "heights", "columns"],
  },
  // From what happens by itself to what has to be planned. Each points at something the boards or the ladder offer
  badges: [
    { id: "deep-end", goal: { of: "chasm", count: 1 } },
    { id: "clean-sweep", goal: { of: "chasm", count: 3 } },
    { id: "powder-keg", goal: { of: "blast", count: 3 } },
    { id: "leverage", goal: { of: "lever", count: 2 } },
    { id: "hot-ground", goal: { of: "ground", count: 2 } },
    { id: "ring-lord", goal: { of: "circle" } },
    { id: "kingbreaker", goal: { of: "leader" } },
    { id: "all-home", goal: { of: "unhurt", foes: 5 } },
    { id: "short-work", goal: { of: "fast", rounds: 6, foes: 5 } },
    { id: "one-squad-army", goal: { of: "routed", count: 4 } },
    { id: "against-the-tide", goal: { of: "outnumbered", by: 3 } },
    { id: "champion", goal: { of: "finish", division: 0 } },
    { id: "league-winner", goal: { of: "finish", division: 1 } },
  ],
  // The first battle, one against one, has nobody to give an order to
  orders: { from: 2, choice: 4 },
  // Only large places, because up to ten stand on each side. Not the circle: there heads count
  ways: {
    from: 5,
    maps: [
      "ramparts",
      "bridges",
      "portals",
      "heights",
      "springs",
      "powder",
      "walkways",
      "columns",
      "rapids",
      "starfall",
      "throne-court",
      "clockwork",
      "ice-river",
      "storm-ridge",
      "crossroads",
      "dungeon",
      "moor",
      "arsenal",
      "garden",
    ],
  },
  // From battle 3 on: before that every gem is needed for the army. The prizes follow how rarely it happens by itself
  wagers: {
    ...{ from: 3, offers: 2, stake: gems(1) },
    goals: [
      { id: "wager-chasm", goal: { of: "chasm", count: 1 }, prize: gems(2) },
      { id: "wager-chasms", goal: { of: "chasm", count: 2 }, prize: gems(5) },
      { id: "wager-blast", goal: { of: "blast", count: 2 }, prize: gems(4) },
      { id: "wager-lever", goal: { of: "lever", count: 1 }, prize: gems(3) },
      { id: "wager-ground", goal: { of: "ground", count: 1 }, prize: gems(3) },
      { id: "wager-hero", goal: { of: "routed", count: 3 }, prize: gems(3) },
      { id: "wager-fast", goal: { of: "fast", rounds: 6, foes: 3 }, prize: gems(5) },
      { id: "wager-unhurt", goal: { of: "unhurt", foes: 3 }, prize: gems(7) },
    ],
  },
  // Only for whoever is on the third rank: something to spend gems on in the leagues
  levels: { experience: 60, cost: gems(3), shield: 2, most: 5 },
  division: {
    ...{ level: 1, raised: 20 },
    steps: [
      {
        map: "ramparts",
        others: ["heights", "springs", "throne-court", "ice-river", "crossroads", "dungeon", "arsenal"],
        joins: [],
        reward: gems(11),
        foes: [
          ...foes(3, GUARD),
          ...foes(2, FIGHTER, FIGHTER, SKIRMISHER, SHOOTER, CASTER, SPECIALIST, CHAMPION, GUARD),
        ],
      },
      {
        map: "stone-circle",
        others: ["altars", "throne-court"],
        joins: [],
        reward: gems(11),
        foes: [
          ...foes(3, FIGHTER, SHOOTER),
          // As many as the player has: in the circle heads count
          ...foes(2, FIGHTER, SKIRMISHER, SHOOTER, GUARD, GUARD, CASTER, SPECIALIST, CHAMPION),
        ],
      },
      {
        map: "powder",
        others: ["rapids", "starfall", "clockwork", "storm-ridge", "moor", "garden"],
        joins: [],
        reward: gems(12),
        foes: [
          ...foes(3, FIGHTER, CHAMPION),
          ...foes(2, FIGHTER, SKIRMISHER, SHOOTER, GUARD, CASTER, SPECIALIST, COLOSSUS),
        ],
      },
      {
        map: "altars",
        others: ["stone-circle", "throne-court"],
        joins: [],
        reward: gems(12),
        foes: [
          ...foes(3, FIGHTER, SHOOTER, GUARD),
          // As many as the player has, as in the stone circle
          ...foes(2, FIGHTER, SKIRMISHER, GUARD, CASTER, FAR_SHOOTER, SPECIALIST, CHAMPION),
        ],
      },
      {
        map: "columns",
        others: ["bridges", "portals", "rapids", "clockwork", "crossroads", "dungeon"],
        joins: [],
        reward: gems(13),
        foes: [
          ...foes(3, FIGHTER, GUARD, CASTER, CHAMPION),
          ...foes(2, FIGHTER, SKIRMISHER, SHOOTER, FAR_SHOOTER, SPECIALIST, COLOSSUS),
        ],
      },
      {
        map: "coliseum",
        joins: [],
        reward: { ...gems(15), ...seals(2) },
        boss: true,
        foes: [...foes(3, FIGHTER, SHOOTER), ...foes(2, SKIRMISHER, GUARD, CASTER, FAR_SHOOTER, SPECIALIST)],
      },
    ],
  },
  steps: [
    { map: "yard", joins: [FIGHTER], reward: gems(4), foes: foes(1, FIGHTER) },
    { map: "brink", joins: [SHOOTER, GUARD], reward: gems(5), foes: foes(1, FIGHTER, SHOOTER) },
    {
      map: "ramparts",
      others: ["brink", "heights"],
      joins: [],
      reward: gems(6),
      foes: foes(1, FIGHTER, FIGHTER, SHOOTER),
    },
    {
      map: "lake",
      others: ["ramparts", "heights"],
      joins: [CASTER],
      reward: gems(7),
      foes: foes(1, FIGHTER, FIGHTER, GUARD, CASTER),
    },
    {
      map: "portals",
      others: ["bridges", "lake", "throne-court", "starfall", "clockwork", "crossroads", "dungeon"],
      joins: [],
      reward: gems(7),
      foes: foes(1, FIGHTER, FIGHTER, SHOOTER, GUARD, CASTER),
    },
    {
      map: "powder",
      others: ["columns", "ramparts"],
      joins: [CHAMPION],
      reward: { ...gems(8), ...seals(1) },
      boss: true,
      foes: foes(1, FIGHTER, SHOOTER),
    },
    {
      map: "heights",
      others: ["ramparts", "bridges", "starfall", "ice-river", "moor", "garden"],
      joins: [],
      reward: gems(9),
      foes: [
        ...foes(2, FIGHTER, SHOOTER, GUARD),
        ...foes(1, FIGHTER, SKIRMISHER, SPECIALIST, CASTER, CHAMPION),
      ],
    },
    {
      map: "stone-circle",
      others: ["altars", "throne-court"],
      joins: [],
      reward: gems(11),
      foes: [
        ...foes(2, FIGHTER, SKIRMISHER, SHOOTER, GUARD, CASTER, CHAMPION),
        ...foes(1, FAR_SHOOTER, GUARD),
      ],
    },
    {
      map: "springs",
      others: [
        "columns",
        "heights",
        "throne-court",
        "clockwork",
        "crossroads",
        "dungeon",
        "moor",
        "arsenal",
        "garden",
      ],
      joins: [],
      reward: gems(12),
      foes: [
        ...foes(2, FIGHTER, SHOOTER, GUARD, CASTER, CHAMPION),
        ...foes(1, SKIRMISHER, GUARD, FAR_SHOOTER, SPECIALIST),
      ],
    },
    {
      map: "walkways",
      others: ["powder", "portals", "starfall", "storm-ridge", "crossroads", "arsenal"],
      joins: [],
      reward: gems(12),
      foes: [
        ...foes(2, FIGHTER, SKIRMISHER, SHOOTER, GUARD, CASTER, CHAMPION),
        ...foes(1, FIGHTER, SHOOTER, FAR_SHOOTER),
      ],
    },
    {
      map: "rapids",
      others: ["columns", "walkways", "bridges", "ice-river", "storm-ridge"],
      joins: [],
      reward: gems(13),
      foes: [
        ...foes(3, FIGHTER, GUARD),
        ...foes(2, FIGHTER, SKIRMISHER, SHOOTER, CASTER, CHAMPION),
        ...foes(1, FAR_SHOOTER, COLOSSUS),
      ],
    },
    {
      map: "coliseum",
      joins: [],
      reward: { ...gems(13), ...seals(2) },
      boss: true,
      foes: [...foes(3, FIGHTER), ...foes(2, SHOOTER, SKIRMISHER, CASTER), ...foes(1, GUARD, FAR_SHOOTER)],
    },
  ],
} satisfies LadderDef;
