// Puzzles: to be won in a single round, without luck and without a turn of the enemy. Found with
// `npm run puzzles -- --find <map>`, which also says whether all of them can still be solved after a rule or a unit has changed.
// From easy to hard.
import type { BattleDef, MapDef } from "../../src/story/types.ts";

/** Several puzzles share the ground and differ in what stands on it. */
const grounds = {
  edge: {
    legend: { f: "flagstone", x: "abyss", r: "rubble" },
    rows: [
      "f0 f0 f0 f0 x0 f0 f0 f0",
      "f0 f0 r0 f0 f0 f0 x0 f0",
      "f0 f0 f0 f0 f0 f0 x0 f0",
      "f0 f0 f0 x0 f0 f0 f0 f0",
      "f0 r0 f0 x0 f0 f0 r0 f0",
      "f0 f0 f0 f0 f0 f0 x0 x0",
    ],
  },
  ice: {
    legend: { s: "snow", i: "ice", x: "abyss" },
    rows: [
      "s0 s0 s0 i0 i0 i0 s0 s0",
      "s0 s0 i0 i0 i0 i0 i0 x0",
      "s0 s0 s0 i0 i0 i0 i0 s0",
      "s0 s0 i0 i0 i0 i0 i0 s0",
      "s0 s0 s0 i0 i0 i0 x0 x0",
      "s0 s0 s0 s0 i0 s0 s0 s0",
    ],
  },
  lever: {
    legend: { d: "sand", r: "grate", p: "spikes" },
    rows: [
      "d0 d0 d0 d0 r0 r0 d0 d0",
      "d0 d0 d0 r0 r0 r0 r0 d0",
      "d0 d0 d0 d0 r0 d0 r0 d0",
      "d0 d0 d0 r0 r0 d0 d0 d0",
      "d0 d0 d0 d0 p0 p0 r0 d0",
      "d0 d0 d0 d0 d0 p0 d0 d0",
    ],
  },
  gates: {
    legend: { g: "moss", m: "moon-gate", x: "abyss", t: "thicket" },
    rows: [
      "g0 g0 g0 g0 x0 g0 g0 g0",
      "g0 g0 m0 g0 x0 g0 m0 g0",
      "g0 g0 g0 g0 x0 g0 g0 g0",
      "g0 g0 g0 g0 x0 g0 g0 x0",
      "g0 t0 g0 g0 g0 g0 t0 g0",
      "g0 g0 g0 g0 x0 g0 g0 g0",
    ],
  },
  // Whoever is shoved into the water does not stay where the shove ends
  river: {
    legend: { g: "moss", d: "stream-down", e: "stream-east", u: "stream-up", x: "abyss", t: "thicket" },
    rows: [
      "g0 g0 g0 x0 d0 g0 g0 g0",
      "g0 g0 g0 g0 d0 g0 u0 g0",
      "g0 e0 e0 g0 d0 g0 u0 g0",
      "g0 g0 g0 g0 d0 g0 u0 g0",
      "g0 t0 g0 g0 x0 g0 g0 g0",
      "g0 g0 g0 g0 g0 e0 e0 x0",
    ],
  },
  // The first one cracks it, the next one falls
  boards: {
    legend: { f: "flagstone", p: "planks", s: "splinters", x: "abyss", r: "rubble" },
    rows: [
      "f0 f0 f0 p0 s0 f0 f0 f0",
      "f0 f0 p0 p0 s0 s0 f0 f0",
      "f0 r0 f0 f0 f0 p0 p0 f0",
      "f0 f0 f0 s0 x0 f0 s0 f0",
      "f0 f0 r0 p0 s0 f0 f0 f0",
      "f0 f0 f0 f0 f0 p0 s0 f0",
    ],
  },
  powder: {
    legend: { a: "ash", c: "cinders" },
    rows: [
      "a0 a0 a0 a0 a0 a0 a0 a0",
      "a0 a0 c0 a0 a0 c0 a0 a0",
      "a0 a0 a0 a0 a0 a0 a0 a0",
      "a0 a0 a0 a0 c0 a0 a0 a0",
      "a0 c0 a0 a0 a0 a0 a0 a0",
      "a0 a0 a0 a0 a0 a0 a0 a0",
    ],
  },
  // Two pairs of gates: which one leads where it helps?
  doors: {
    legend: { g: "moss", m: "moon-gate", s: "sun-gate", x: "abyss", t: "thicket" },
    rows: [
      "g0 s0 g0 g0 x0 g0 g0 g0",
      "g0 g0 g0 x0 x0 g0 m0 g0",
      "g0 g0 m0 g0 x0 g0 g0 x0",
      "g0 g0 g0 g0 x0 x0 g0 g0",
      "g0 t0 g0 g0 g0 x0 s0 g0",
      "g0 g0 g0 g0 t0 g0 g0 g0",
    ],
  },
  // Over the ice into the water, and with the water over the edge
  floes: {
    legend: { s: "snow", i: "ice", d: "stream-down", e: "stream-east", x: "abyss", r: "drifts" },
    rows: [
      "s0 s0 s0 i0 i0 d0 s0 s0",
      "s0 s0 i0 i0 i0 d0 i0 s0",
      "s0 r0 s0 i0 d0 i0 i0 s0",
      "s0 s0 s0 i0 d0 i0 i0 x0",
      "s0 s0 i0 i0 x0 s0 r0 s0",
      "s0 s0 s0 e0 e0 x0 s0 s0",
    ],
  },
  // Spikes that rise where a gate lets people out
  cellar: {
    legend: { d: "sand", r: "grate", p: "spikes", m: "moon-gate", x: "abyss" },
    rows: [
      "d0 d0 d0 d0 r0 r0 d0 d0",
      "d0 m0 d0 r0 r0 d0 r0 d0",
      "d0 d0 d0 d0 p0 r0 m0 r0",
      "d0 d0 d0 r0 r0 d0 r0 d0",
      "d0 d0 d0 d0 x0 p0 r0 d0",
      "d0 d0 d0 d0 x0 d0 d0 d0",
    ],
  },
  // Ways to stand in a line, and a chasm that a bolt flies over
  range: {
    legend: { f: "flagstone", x: "abyss", r: "rubble", p: "spikes" },
    rows: [
      "f0 f0 f0 f0 f0 p0 f0 f0",
      "f0 f0 r0 f0 f0 f0 f0 x0",
      "f0 f0 f0 f0 x0 f0 f0 f0",
      "f0 f0 f0 f0 f0 x0 f0 p0",
      "f0 r0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 p0 f0 x0 f0",
    ],
  },
  // All that hangs together burns at once, and somebody stands in it
  hedges: {
    legend: { g: "grass", b: "brambles", f: "flagstone", x: "abyss" },
    rows: [
      "g0 g0 g0 g0 b0 b0 g0 g0",
      "g0 g0 g0 b0 b0 g0 g0 f0",
      "g0 g0 f0 f0 g0 g0 b0 b0",
      "g0 g0 f0 g0 g0 x0 b0 g0",
      "g0 g0 g0 b0 b0 g0 g0 g0",
      "g0 g0 g0 g0 b0 g0 f0 x0",
    ],
  },
} satisfies Readonly<Record<string, Pick<MapDef, "legend" | "rows">>>;

const obstacle = (id: string, column: number, row: number) => ({ obstacle: id, column, row });
const at = (unit: string, column: number, row: number) => ({ unit, column, row });
const hurt = (unit: string, column: number, row: number, health: number) => ({ unit, column, row, health });

export const puzzleMaps = [
  {
    id: "riddle-brink-place",
    ...grounds.edge,
    obstacles: [obstacle("barrel", 4, 1), obstacle("thorn-post", 3, 2)],
  },
  {
    id: "riddle-slide-place",
    ...grounds.ice,
    obstacles: [obstacle("thorn-post", 5, 0), obstacle("barrel", 4, 0)],
  },
  {
    id: "riddle-gate-place",
    ...grounds.gates,
    obstacles: [obstacle("barrel", 2, 3), obstacle("thorn-post", 5, 3)],
  },
  {
    id: "riddle-grate-place",
    ...grounds.lever,
    obstacles: [obstacle("spike-lever", 3, 3), obstacle("barrel", 5, 0)],
  },
  {
    id: "riddle-fuse-place",
    ...grounds.powder,
    obstacles: [
      obstacle("barrel", 5, 1),
      obstacle("barrel", 5, 3),
      obstacle("barrel", 3, 1),
      obstacle("wall", 3, 2),
    ],
  },
  {
    id: "riddle-hexes-place",
    ...grounds.edge,
    obstacles: [obstacle("barrel", 5, 2), obstacle("thorn-post", 5, 5)],
  },
  {
    id: "riddle-hooks-place",
    ...grounds.lever,
    obstacles: [obstacle("spike-lever", 4, 5), obstacle("barrel", 2, 0)],
  },
  {
    id: "riddle-thaw-place",
    ...grounds.ice,
    obstacles: [obstacle("thorn-post", 2, 2), obstacle("barrel", 4, 4)],
  },
  {
    id: "riddle-guards-place",
    ...grounds.lever,
    obstacles: [obstacle("spike-lever", 4, 3), obstacle("barrel", 2, 4)],
  },
  {
    id: "riddle-ambush-place",
    ...grounds.gates,
    obstacles: [obstacle("barrel", 6, 1), obstacle("thorn-post", 5, 5)],
  },
  {
    id: "riddle-bones-place",
    ...grounds.powder,
    obstacles: [
      obstacle("barrel", 3, 5),
      obstacle("barrel", 3, 0),
      obstacle("barrel", 2, 3),
      obstacle("wall", 3, 3),
    ],
  },
  {
    id: "riddle-friend-place",
    ...grounds.powder,
    obstacles: [
      obstacle("barrel", 2, 4),
      obstacle("barrel", 3, 3),
      obstacle("barrel", 5, 1),
      obstacle("wall", 5, 5),
    ],
  },
  {
    id: "riddle-cracks-place",
    ...grounds.boards,
    obstacles: [obstacle("barrel", 5, 0), obstacle("thorn-post", 6, 4)],
  },
  {
    id: "riddle-ferry-place",
    ...grounds.river,
    obstacles: [obstacle("thorn-post", 6, 2), obstacle("barrel", 4, 5)],
  },
  {
    id: "riddle-planks-place",
    ...grounds.boards,
    obstacles: [obstacle("barrel", 3, 3), obstacle("thorn-post", 6, 0)],
  },
  {
    id: "riddle-farewell-place",
    ...grounds.river,
    obstacles: [obstacle("thorn-post", 2, 5), obstacle("barrel", 6, 4)],
  },
  {
    id: "riddle-flasks-place",
    ...grounds.boards,
    obstacles: [obstacle("barrel", 6, 3), obstacle("thorn-post", 3, 1)],
  },
  {
    id: "riddle-driftwood-place",
    ...grounds.river,
    obstacles: [obstacle("thorn-post", 6, 5), obstacle("barrel", 5, 4)],
  },
  {
    id: "riddle-floe-place",
    ...grounds.floes,
    obstacles: [obstacle("barrel", 4, 2), obstacle("thorn-post", 5, 3)],
  },
  {
    id: "riddle-twogates-place",
    ...grounds.doors,
    obstacles: [obstacle("barrel", 5, 1), obstacle("thorn-post", 2, 0)],
  },
  {
    id: "riddle-cellar-place",
    ...grounds.cellar,
    obstacles: [obstacle("spike-lever", 5, 2), obstacle("barrel", 5, 0)],
  },
  {
    id: "riddle-meltwater-place",
    ...grounds.floes,
    obstacles: [obstacle("barrel", 3, 0), obstacle("thorn-post", 2, 3)],
  },
  {
    id: "riddle-backdoor-place",
    ...grounds.cellar,
    obstacles: [obstacle("spike-lever", 2, 5), obstacle("barrel", 5, 3)],
  },
  {
    id: "riddle-threshold-place",
    ...grounds.doors,
    obstacles: [obstacle("barrel", 3, 0), obstacle("thorn-post", 5, 5)],
  },
  {
    id: "riddle-bolt-place",
    ...grounds.range,
    obstacles: [obstacle("ballista", 4, 4), obstacle("barrel", 4, 3)],
  },
  {
    id: "riddle-recoil-place",
    ...grounds.range,
    obstacles: [obstacle("ballista", 4, 0), obstacle("barrel", 3, 3)],
  },
  {
    id: "riddle-embers-place",
    ...grounds.hedges,
    obstacles: [obstacle("barrel", 4, 4), obstacle("ballista-last", 6, 5)],
  },
  {
    id: "riddle-volley-place",
    ...grounds.range,
    obstacles: [obstacle("ballista", 2, 3), obstacle("barrel", 6, 3)],
  },
  {
    id: "riddle-tinderbox-place",
    ...grounds.hedges,
    obstacles: [obstacle("barrel", 3, 1), obstacle("ballista-last", 4, 2)],
  },
  {
    id: "riddle-blaze-place",
    ...grounds.hedges,
    obstacles: [obstacle("barrel", 2, 5), obstacle("ballista-last", 2, 4)],
  },
] satisfies MapDef[];

export const puzzles = [
  {
    ...{ id: "riddle-brink", map: "riddle-brink-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.knifer", 2, 0), at("darkelves.witch", 2, 2)] },
    defender: {
      faction: "humans",
      squads: [hurt("humans.grenadier", 7, 0, 9), at("humans.swordsman", 5, 5)],
    },
  },
  {
    ...{ id: "riddle-slide", map: "riddle-slide-place", puzzle: true },
    attacker: { faction: "demons", squads: [at("demons.horned", 1, 4), at("demons.tormentor", 2, 0)] },
    defender: {
      faction: "dwarves",
      squads: [hurt("dwarves.bombardier", 6, 1, 7), at("dwarves.marksman", 4, 4)],
    },
  },
  {
    ...{ id: "riddle-gate", map: "riddle-gate-place", puzzle: true },
    attacker: {
      faction: "necromancers",
      squads: [at("necromancers.lich", 3, 4), at("necromancers.caller", 3, 0)],
    },
    defender: {
      faction: "dwarves",
      squads: [hurt("dwarves.runesmith", 7, 1, 6), hurt("dwarves.bombardier", 5, 2, 10)],
    },
  },
  {
    ...{ id: "riddle-grate", map: "riddle-grate-place", puzzle: true },
    attacker: {
      faction: "necromancers",
      squads: [at("necromancers.boneguard", 1, 5), at("necromancers.plague", 1, 2)],
    },
    defender: {
      faction: "dwarves",
      squads: [
        hurt("dwarves.axeman", 7, 0, 6),
        hurt("dwarves.axeman", 6, 4, 8),
        hurt("dwarves.hammerer", 7, 1, 6),
      ],
    },
  },
  {
    ...{ id: "riddle-fuse", map: "riddle-fuse-place", puzzle: true },
    attacker: { faction: "demons", squads: [at("demons.spitter", 0, 3), at("demons.tormentor", 1, 2)] },
    defender: { faction: "orcs", squads: [hurt("orcs.shaman", 5, 2, 13), hurt("orcs.hurler", 7, 0, 5)] },
  },
  {
    ...{ id: "riddle-hexes", map: "riddle-hexes-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.witch", 1, 3), at("darkelves.weaver", 2, 1)] },
    defender: {
      faction: "orcs",
      squads: [hurt("orcs.hurler", 5, 0, 13), hurt("orcs.brewer", 6, 0, 13), at("orcs.berserker", 4, 3)],
    },
  },
  {
    ...{ id: "riddle-hooks", map: "riddle-hooks-place", puzzle: true },
    attacker: { faction: "dwarves", squads: [at("dwarves.hookman", 1, 2), at("dwarves.hookman", 1, 3)] },
    defender: {
      faction: "necromancers",
      squads: [at("necromancers.caller", 5, 0), at("necromancers.caller", 3, 1)],
    },
  },
  {
    ...{ id: "riddle-thaw", map: "riddle-thaw-place", puzzle: true },
    attacker: { faction: "orcs", squads: [at("orcs.shaman", 2, 5), at("orcs.basher", 2, 3)] },
    defender: {
      faction: "darkelves",
      squads: [
        at("darkelves.assassin", 5, 4),
        hurt("darkelves.blade", 6, 2, 12),
        hurt("darkelves.weaver", 6, 0, 13),
      ],
    },
  },
  {
    ...{ id: "riddle-guards", map: "riddle-guards-place", puzzle: true },
    attacker: {
      faction: "humans",
      squads: [at("humans.guard", 2, 1), at("humans.priest", 1, 5), at("humans.guard", 1, 0)],
    },
    defender: {
      faction: "demons",
      squads: [hurt("demons.bloodpriest", 7, 0, 13), hurt("demons.tormentor", 4, 1, 13)],
    },
  },
  {
    ...{ id: "riddle-ambush", map: "riddle-ambush-place", puzzle: true },
    attacker: {
      faction: "demons",
      squads: [at("demons.warlock", 0, 1), at("demons.tormentor", 2, 1), at("demons.spitter", 3, 1)],
    },
    defender: {
      faction: "darkelves",
      squads: [hurt("darkelves.assassin", 7, 1, 21), at("darkelves.blade", 7, 2)],
    },
  },
  {
    ...{ id: "riddle-bones", map: "riddle-bones-place", puzzle: true },
    attacker: {
      faction: "necromancers",
      squads: [
        at("necromancers.boneguard", 0, 0),
        at("necromancers.lich", 1, 4),
        at("necromancers.boneguard", 2, 0),
      ],
    },
    defender: {
      faction: "demons",
      squads: [
        hurt("demons.horned", 6, 0, 6),
        hurt("demons.bloodpriest", 4, 2, 13),
        at("demons.tormentor", 4, 0),
      ],
    },
  },
  {
    ...{ id: "riddle-friend", map: "riddle-friend-place", puzzle: true },
    attacker: {
      faction: "dwarves",
      squads: [at("dwarves.hookman", 1, 0), at("dwarves.bombardier", 0, 0), at("dwarves.axeman", 2, 5)],
    },
    defender: { faction: "orcs", squads: [hurt("orcs.berserker", 7, 3, 13), hurt("orcs.basher", 7, 2, 24)] },
  },
  // These six have a river and rotten planks, and begin with an easy one again
  {
    ...{ id: "riddle-cracks", map: "riddle-cracks-place", puzzle: true },
    attacker: { faction: "dwarves", squads: [at("dwarves.bombardier", 0, 5), at("dwarves.hookman", 2, 5)] },
    defender: { faction: "demons", squads: [at("demons.lasher", 7, 2), hurt("demons.spitter", 3, 2, 9)] },
  },
  {
    ...{ id: "riddle-ferry", map: "riddle-ferry-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.warden", 1, 5), at("darkelves.witch", 2, 0)] },
    defender: { faction: "demons", squads: [hurt("demons.fiend", 7, 0, 7), at("demons.warlock", 5, 2)] },
  },
  {
    ...{ id: "riddle-planks", map: "riddle-planks-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.witch", 2, 0), at("darkelves.warden", 0, 5)] },
    defender: { faction: "orcs", squads: [at("orcs.shaman", 5, 5), at("orcs.hunter", 6, 4)] },
  },
  {
    ...{ id: "riddle-farewell", map: "riddle-farewell-place", puzzle: true },
    attacker: {
      faction: "necromancers",
      squads: [
        at("necromancers.boneguard", 3, 5),
        at("necromancers.caller", 2, 4),
        at("necromancers.boneguard", 2, 1),
      ],
    },
    defender: {
      faction: "darkelves",
      squads: [
        at("darkelves.blade", 6, 5),
        hurt("darkelves.witch", 7, 2, 7),
        hurt("darkelves.knifer", 4, 1, 8),
      ],
    },
  },
  {
    ...{ id: "riddle-flasks", map: "riddle-flasks-place", puzzle: true },
    attacker: {
      faction: "necromancers",
      squads: [at("necromancers.plague", 1, 3), at("necromancers.plague", 1, 2)],
    },
    defender: {
      faction: "humans",
      squads: [
        hurt("humans.lancer", 7, 4, 18),
        hurt("humans.swordsman", 7, 5, 5),
        hurt("humans.grenadier", 5, 3, 20),
      ],
    },
  },
  {
    ...{ id: "riddle-driftwood", map: "riddle-driftwood-place", puzzle: true },
    attacker: { faction: "demons", squads: [at("demons.spitter", 1, 2), at("demons.tormentor", 3, 1)] },
    defender: {
      faction: "orcs",
      squads: [hurt("orcs.hurler", 6, 2, 8), hurt("orcs.basher", 7, 0, 7), at("orcs.basher", 5, 5)],
    },
  },
  // Six more with two pairs of gates, water under ice and a lever behind a gate, and again from easy to hard
  {
    ...{ id: "riddle-floe", map: "riddle-floe-place", puzzle: true },
    attacker: { faction: "demons", squads: [at("demons.spitter", 0, 3), at("demons.tormentor", 3, 3)] },
    defender: {
      faction: "dwarves",
      squads: [hurt("dwarves.marksman", 5, 4, 8), hurt("dwarves.hookman", 7, 1, 13)],
    },
  },
  {
    ...{ id: "riddle-twogates", map: "riddle-twogates-place", puzzle: true },
    attacker: {
      faction: "necromancers",
      squads: [
        at("necromancers.plague", 1, 4),
        at("necromancers.boneguard", 0, 0),
        at("necromancers.boneguard", 1, 2),
      ],
    },
    defender: {
      faction: "darkelves",
      squads: [
        hurt("darkelves.knifer", 7, 3, 7),
        hurt("darkelves.weaver", 7, 4, 15),
        at("darkelves.nighthunter", 4, 4),
      ],
    },
  },
  {
    ...{ id: "riddle-cellar", map: "riddle-cellar-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.warden", 2, 5), at("darkelves.witch", 2, 1)] },
    defender: {
      faction: "orcs",
      squads: [hurt("orcs.berserker", 4, 1, 8), hurt("orcs.thrower", 4, 3, 8), at("orcs.brawler", 5, 5)],
    },
  },
  {
    ...{ id: "riddle-meltwater", map: "riddle-meltwater-place", puzzle: true },
    attacker: {
      faction: "humans",
      squads: [at("humans.grenadier", 3, 3), at("humans.guard", 3, 5), at("humans.guard", 2, 1)],
    },
    defender: { faction: "orcs", squads: [hurt("orcs.thrower", 4, 2, 16), at("orcs.hurler", 3, 4)] },
  },
  {
    ...{ id: "riddle-backdoor", map: "riddle-backdoor-place", puzzle: true },
    attacker: {
      faction: "dwarves",
      squads: [at("dwarves.shieldbearer", 3, 4), at("dwarves.bombardier", 1, 0)],
    },
    defender: { faction: "orcs", squads: [hurt("orcs.brawler", 7, 4, 22), hurt("orcs.berserker", 7, 3, 22)] },
  },
  {
    ...{ id: "riddle-threshold", map: "riddle-threshold-place", puzzle: true },
    attacker: {
      faction: "orcs",
      squads: [at("orcs.shaman", 0, 2), at("orcs.brewer", 0, 5), at("orcs.basher", 0, 4)],
    },
    defender: {
      faction: "necromancers",
      squads: [
        hurt("necromancers.skeleton", 7, 1, 5),
        at("necromancers.reaper", 6, 2),
        hurt("necromancers.plague", 3, 2, 7),
      ],
    },
  },
  // Six more with ballistas and brambles, and again from easy to hard
  {
    ...{ id: "riddle-bolt", map: "riddle-bolt-place", puzzle: true },
    attacker: {
      faction: "necromancers",
      squads: [at("necromancers.caller", 1, 0), at("necromancers.wraith", 1, 1)],
    },
    defender: {
      faction: "darkelves",
      squads: [hurt("darkelves.witch", 7, 4, 12), at("darkelves.nighthunter", 5, 4)],
    },
  },
  {
    ...{ id: "riddle-recoil", map: "riddle-recoil-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.warden", 1, 0), at("darkelves.witch", 3, 2)] },
    defender: { faction: "humans", squads: [at("humans.guard", 4, 5), hurt("humans.swordsman", 5, 0, 10)] },
  },
  {
    ...{ id: "riddle-embers", map: "riddle-embers-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.weaver", 0, 5), at("darkelves.witch", 1, 3)] },
    defender: {
      faction: "demons",
      squads: [hurt("demons.tormentor", 5, 4, 13), hurt("demons.imp", 7, 3, 7)],
    },
  },
  {
    ...{ id: "riddle-volley", map: "riddle-volley-place", puzzle: true },
    attacker: { faction: "darkelves", squads: [at("darkelves.weaver", 0, 3), at("darkelves.warden", 2, 4)] },
    defender: {
      faction: "orcs",
      squads: [hurt("orcs.hurler", 7, 4, 13), hurt("orcs.basher", 3, 2, 11), hurt("orcs.brewer", 4, 0, 12)],
    },
  },
  {
    ...{ id: "riddle-tinderbox", map: "riddle-tinderbox-place", puzzle: true },
    attacker: {
      faction: "humans",
      squads: [at("humans.guard", 0, 4), at("humans.guard", 1, 2), at("humans.priest", 2, 3)],
    },
    defender: {
      faction: "demons",
      squads: [hurt("demons.warlock", 7, 4, 5), hurt("demons.spitter", 4, 0, 13)],
    },
  },
  {
    ...{ id: "riddle-blaze", map: "riddle-blaze-place", puzzle: true },
    attacker: {
      faction: "demons",
      squads: [at("demons.tormentor", 0, 4), at("demons.horned", 1, 1), at("demons.horned", 3, 4)],
    },
    defender: {
      faction: "dwarves",
      squads: [hurt("dwarves.hookman", 6, 1, 6), hurt("dwarves.shieldbearer", 5, 5, 10)],
    },
  },
] satisfies BattleDef[];
