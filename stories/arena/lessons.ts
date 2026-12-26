// The training ground: small battles, always the same, each about one thing that wins them. The enemies begin
// at the easiest level. Measured with scripts/agent/lessons.mjs.
import type { BattleDef, MapDef } from "../../src/story/types.ts";

const legend = { g: "grass", s: "snow", i: "ice", x: "abyss", f: "flagstone", h: "heath", m: "moss" };
const more = { d: "sand", p: "spikes", r: "grate", u: "dunes", o: "moon-gate", w: "stream-up" };
const latest = { b: "brambles", k: "planks", t: "thicket" };

export const maps = [
  {
    id: "drill-yard",
    legend: { g: legend.g },
    rows: [
      "g0 g0 g0 g0 g0 g0 g0 g0 g0",
      "g0 g0 g0 g0 g0 g0 g0 g0 g0",
      "g0 g0 g0 g0 g0 g0 g0 g0 g0",
      "g0 g0 g0 g0 g0 g0 g0 g0 g0",
      "g0 g0 g0 g0 g0 g0 g0 g0 g0",
      "g0 g0 g0 g0 g0 g0 g0 g0 g0",
    ],
    obstacles: [
      { obstacle: "barrel", column: 4, row: 2 },
      { obstacle: "barrel", column: 5, row: 4 },
      { obstacle: "crates", column: 3, row: 0 },
    ],
  },
  // A narrow way between two holes
  {
    id: "drill-ledge",
    legend: { f: legend.f, x: legend.x },
    rows: [
      "f0 f0 f0 x0 x0 f0 f0 f0 f0",
      "f0 f0 f0 x0 x0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 x0 x0 f0 f0 f0 f0",
      "f0 f0 f0 x0 x0 f0 f0 f0 f0",
    ],
  },
  {
    id: "drill-ice",
    legend: { s: legend.s, i: legend.i, x: legend.x },
    rows: [
      "s0 s0 s0 s0 i0 i0 s0 s0 s0",
      "s0 s0 s0 i0 i0 i0 i0 x0 s0",
      "s0 s0 s0 i0 i0 i0 i0 i0 x0",
      "s0 s0 s0 i0 i0 i0 i0 x0 s0",
      "s0 s0 s0 i0 i0 i0 i0 i0 s0",
      "s0 s0 s0 s0 i0 i0 s0 s0 s0",
    ],
  },
  {
    id: "drill-lever",
    legend: { d: more.d, r: more.r },
    rows: [
      "d0 d0 d0 d0 d0 d0 d0 d0 d0",
      "d0 d0 d0 d0 r0 r0 r0 r0 d0",
      "d0 d0 d0 d0 r0 r0 r0 r0 d0",
      "d0 d0 d0 d0 r0 r0 r0 r0 d0",
      "d0 d0 d0 d0 r0 r0 r0 r0 d0",
      "d0 d0 d0 d0 d0 d0 d0 d0 d0",
    ],
    obstacles: [{ obstacle: "spike-lever", column: 2, row: 1 }],
  },
  {
    id: "drill-hill",
    legend: { m: legend.m, h: legend.h },
    rows: [
      "m0 m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 h1 h1 m0 m0 m0 m0 m0 m0",
      "m0 m0 h1 h1 h1 m0 m0 m0 m0 m0",
      "m0 m0 h1 h1 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0 m0",
    ],
  },
  // Spikes in front of whoever shoots
  {
    id: "drill-hook",
    legend: { d: more.d, p: more.p, u: more.u },
    rows: [
      "d0 d0 d0 d0 d0 p0 d0 d0 d0",
      "d0 d0 d0 d0 p0 p0 d0 d0 d0",
      "d0 d0 d0 d0 p0 p0 d0 d0 d0",
      "d0 d0 d0 d0 p0 p0 d0 d0 d0",
      "d0 d0 d0 d0 d0 p0 d0 d0 d0",
      "d0 u0 u0 d0 d0 d0 d0 d0 d0",
    ],
  },
  // The long way around the chasm, and the short one through it
  {
    id: "drill-gates",
    legend: { f: legend.f, x: legend.x, o: more.o },
    rows: [
      "f0 f0 f0 f0 x0 x0 f0 f0 f0",
      "f0 f0 f0 x0 x0 f0 f0 f0 f0",
      "f0 f0 o0 f0 x0 x0 f0 o0 f0",
      "f0 f0 f0 x0 x0 f0 f0 f0 f0",
      "f0 f0 f0 f0 x0 x0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
    ],
  },
  // It flows up, and over the edge there
  {
    id: "drill-river",
    legend: { g: legend.g, x: legend.x, w: more.w },
    rows: [
      "g0 g0 g0 g0 g0 x0 x0 g0 g0",
      "g0 g0 g0 g0 x0 x0 g0 g0 g0",
      "g0 g0 g0 g0 w0 w0 g0 g0 g0",
      "g0 g0 g0 w0 w0 g0 g0 g0 g0",
      "g0 g0 g0 w0 w0 g0 g0 g0 g0",
      "g0 g0 w0 w0 g0 g0 g0 g0 g0",
    ],
  },
  {
    id: "drill-posts",
    legend: { d: more.d, u: more.u },
    rows: [
      "d0 d0 d0 d0 d0 d0 d0 d0 d0",
      "d0 d0 d0 d0 d0 d0 d0 d0 d0",
      "d0 d0 d0 d0 d0 d0 d0 d0 d0",
      "d0 d0 d0 d0 d0 d0 d0 d0 d0",
      "d0 d0 d0 d0 d0 d0 d0 d0 d0",
      "d0 u0 u0 d0 d0 d0 d0 d0 d0",
    ],
    obstacles: [
      { obstacle: "thorn-post", column: 5, row: 1 },
      { obstacle: "thorn-post", column: 5, row: 2 },
      { obstacle: "thorn-post", column: 5, row: 3 },
      { obstacle: "thorn-post", column: 5, row: 4 },
    ],
  },
  {
    id: "drill-throne",
    legend: { f: legend.f },
    rows: [
      "f0 f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0 f0",
    ],
    obstacles: [
      { obstacle: "wall", column: 5, row: 2 },
      { obstacle: "wall", column: 5, row: 3 },
    ],
  },
  // The wind blows up here, over the edge
  {
    id: "drill-ridge",
    legend: { h: legend.h, x: legend.x },
    rows: [
      "h0 h0 h0 x0 x0 x0 x0 h0 h0",
      "h0 h0 h0 h0 h0 h0 h0 h0 h0",
      "h0 h0 h0 h0 h0 h0 h0 h0 h0",
      "h0 h0 h0 h0 h0 h0 h0 h0 h0",
      "h0 h0 h0 h0 h0 h0 h0 h0 h0",
    ],
    obstacles: [{ obstacle: "pillar", column: 2, row: 3 }],
  },
  // Spikes that rise and sink across the whole way
  {
    id: "drill-clock",
    legend: { f: legend.f, r: more.r },
    rows: [
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 r0 r0 r0 f0 f0 f0",
      "f0 f0 f0 r0 r0 r0 f0 f0 f0",
      "f0 f0 f0 r0 r0 r0 f0 f0 f0",
      "f0 f0 f0 r0 r0 r0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
    ],
  },
  {
    id: "drill-cage",
    legend: { f: legend.f },
    rows: [
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
    ],
    obstacles: [{ obstacle: "cage", column: 3, row: 2 }],
  },
  // Shooters behind a fence
  {
    id: "drill-fence",
    legend: { m: legend.m },
    rows: [
      "m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0",
    ],
    obstacles: [
      { obstacle: "palisade", column: 5, row: 1 },
      { obstacle: "palisade", column: 5, row: 2 },
      { obstacle: "palisade", column: 5, row: 3 },
      { obstacle: "palisade", column: 5, row: 4 },
    ],
  },
  // A ballista, and a whole row in front of it
  {
    id: "drill-range",
    legend: { f: legend.f },
    rows: [
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
    ],
    obstacles: [{ obstacle: "ballista", column: 3, row: 2 }],
  },
  // A hedge that grows on both sides
  {
    id: "drill-thorns",
    legend: { g: legend.g, f: legend.f, b: latest.b },
    rows: [
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
      "g0 g0 g0 g0 b0 b0 g0 g0 g0",
      "g0 g0 g0 g0 b0 b0 g0 g0 g0",
      "g0 g0 g0 g0 b0 b0 g0 g0 g0",
      "g0 g0 g0 g0 b0 b0 g0 g0 g0",
      "f0 f0 f0 f0 f0 f0 f0 f0 f0",
    ],
  },
  // Wide and open, so that shooters see everybody
  {
    id: "drill-murk",
    legend: { m: legend.m, t: latest.t },
    rows: [
      "m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 t0 m0 m0 m0 t0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0",
      "m0 m0 m0 t0 m0 m0 m0 t0 m0 m0 m0",
      "m0 m0 m0 m0 m0 m0 m0 m0 m0 m0 m0",
    ],
  },
  // Over the chasm only on old boards
  {
    id: "drill-boards",
    legend: { f: legend.f, x: legend.x, k: latest.k },
    rows: [
      "f0 f0 f0 f0 x0 f0 f0 f0 f0",
      "f0 f0 f0 f0 k0 f0 f0 f0 f0",
      "f0 f0 f0 f0 k0 f0 f0 f0 f0",
      "f0 f0 f0 f0 k0 f0 f0 f0 f0",
      "f0 f0 f0 f0 x0 f0 f0 f0 f0",
    ],
  },
] satisfies MapDef[];

const at = (unit: string, column: number, row: number) => ({ unit, column, row });

export const lessons = [
  {
    ...{ id: "keg-ahead", map: "drill-yard", practice: true },
    attacker: {
      faction: "humans",
      squads: [at("humans.swordsman", 3, 2), at("humans.crossbow", 1, 3)],
    },
    defender: {
      faction: "orcs",
      squads: [at("orcs.thrower", 6, 2), at("orcs.thrower", 5, 1), at("orcs.brawler", 5, 3)],
    },
  },
  {
    ...{ id: "ledge", map: "drill-ledge", practice: true },
    attacker: {
      faction: "necromancers",
      squads: [at("necromancers.boneguard", 2, 2), at("necromancers.boneguard", 2, 3)],
    },
    defender: {
      faction: "demons",
      squads: [at("demons.fiend", 6, 2), at("demons.fiend", 6, 3)],
    },
  },
  {
    ...{ id: "slide", map: "drill-ice", practice: true },
    attacker: {
      faction: "darkelves",
      squads: [at("darkelves.witch", 1, 2), at("darkelves.witch", 1, 3), at("darkelves.blade", 2, 4)],
    },
    defender: {
      faction: "dwarves",
      squads: [at("dwarves.golem", 5, 2), at("dwarves.shieldbearer", 5, 3)],
    },
  },
  {
    ...{ id: "right-moment", map: "drill-lever", practice: true },
    attacker: {
      faction: "humans",
      squads: [at("humans.lancer", 2, 2), at("humans.crossbow", 1, 1), at("humans.guard", 2, 3)],
    },
    defender: {
      faction: "necromancers",
      squads: [
        at("necromancers.skeleton", 5, 1),
        at("necromancers.skeleton", 5, 2),
        at("necromancers.skeleton", 5, 3),
        at("necromancers.archer", 7, 2),
      ],
    },
  },
  {
    ...{ id: "hill", map: "drill-hill", practice: true },
    attacker: {
      faction: "dwarves",
      squads: [at("dwarves.marksman", 1, 1), at("dwarves.marksman", 1, 3), at("dwarves.axeman", 1, 2)],
    },
    defender: {
      faction: "orcs",
      squads: [at("orcs.brawler", 8, 1), at("orcs.brawler", 8, 2), at("orcs.brawler", 8, 3)],
    },
  },
  {
    ...{ id: "hook", map: "drill-hook", practice: true },
    attacker: {
      faction: "dwarves",
      squads: [at("dwarves.hookman", 2, 1), at("dwarves.hookman", 2, 3), at("dwarves.axeman", 2, 2)],
    },
    defender: {
      faction: "darkelves",
      squads: [at("darkelves.archer", 6, 1), at("darkelves.archer", 6, 2)],
    },
  },
  {
    ...{ id: "pinned", map: "drill-posts", practice: true },
    attacker: {
      faction: "humans",
      squads: [at("humans.guard", 2, 2), at("humans.guard", 2, 3), at("humans.crossbow", 1, 2)],
    },
    defender: {
      faction: "necromancers",
      squads: [
        at("necromancers.skeleton", 6, 2),
        at("necromancers.skeleton", 6, 3),
        at("necromancers.reaper", 7, 2),
      ],
    },
  },
  {
    ...{ id: "swept-away", map: "drill-river", practice: true },
    attacker: {
      faction: "darkelves",
      squads: [at("darkelves.witch", 1, 2), at("darkelves.witch", 1, 3), at("darkelves.warden", 2, 2)],
    },
    defender: {
      faction: "orcs",
      squads: [at("orcs.brawler", 6, 2), at("orcs.brawler", 6, 3), at("orcs.troll", 7, 3)],
    },
  },
  {
    ...{ id: "shortcut", map: "drill-gates", practice: true },
    attacker: {
      faction: "dwarves",
      squads: [at("dwarves.axeman", 1, 1), at("dwarves.axeman", 1, 2), at("dwarves.axeman", 1, 3)],
    },
    defender: {
      faction: "demons",
      squads: [at("demons.warlock", 6, 1), at("demons.warlock", 6, 3)],
    },
  },
  {
    ...{ id: "crowned", map: "drill-throne", practice: true, captains: { shield: 6 } },
    attacker: {
      faction: "darkelves",
      squads: [
        at("darkelves.assassin", 1, 2),
        at("darkelves.knifer", 1, 1),
        at("darkelves.knifer", 1, 4),
        at("darkelves.archer", 0, 3),
      ],
    },
    defender: {
      faction: "necromancers",
      squads: [
        at("necromancers.skeleton", 6, 1),
        at("necromancers.skeleton", 6, 2),
        at("necromancers.skeleton", 6, 3),
        at("necromancers.reaper", 8, 2),
      ],
    },
  },
  {
    ...{ id: "windblown", map: "drill-ridge", practice: true, wind: { every: 2, force: 2, blows: [1] } },
    attacker: {
      faction: "humans",
      squads: [at("humans.guard", 2, 2), at("humans.guard", 1, 3), at("humans.crossbow", 1, 2)],
    },
    defender: {
      faction: "dwarves",
      squads: [at("dwarves.axeman", 6, 2), at("dwarves.axeman", 6, 3), at("dwarves.golem", 6, 1)],
    },
  },
  {
    ...{ id: "in-time", map: "drill-clock", practice: true },
    rhythm: { every: 2, swap: ["grate", "spikes"] },
    attacker: {
      faction: "necromancers",
      squads: [
        at("necromancers.boneguard", 2, 2),
        at("necromancers.boneguard", 2, 3),
        at("necromancers.archer", 1, 2),
      ],
    },
    defender: {
      faction: "humans",
      squads: [at("humans.swordsman", 6, 1), at("humans.swordsman", 6, 3), at("humans.champion", 7, 2)],
    },
  },
  {
    ...{ id: "jailbreak", map: "drill-cage", practice: true },
    attacker: {
      faction: "orcs",
      squads: [at("orcs.brawler", 1, 1), at("orcs.thrower", 0, 2)],
    },
    defender: {
      faction: "dwarves",
      squads: [at("dwarves.axeman", 7, 1), at("dwarves.axeman", 7, 3), at("dwarves.marksman", 8, 2)],
    },
  },
  {
    ...{ id: "tinder", map: "drill-fence", practice: true },
    attacker: {
      faction: "demons",
      squads: [at("demons.spitter", 1, 1), at("demons.spitter", 1, 4), at("demons.imp", 1, 2)],
    },
    defender: {
      faction: "humans",
      squads: [at("humans.crossbow", 6, 1), at("humans.crossbow", 6, 2), at("humans.priest", 6, 3)],
    },
  },
  {
    ...{ id: "broadside", map: "drill-range", practice: true },
    attacker: {
      faction: "darkelves",
      squads: [at("darkelves.blade", 1, 2), at("darkelves.archer", 1, 3), at("darkelves.warden", 2, 1)],
    },
    defender: {
      faction: "orcs",
      squads: [at("orcs.brawler", 5, 2), at("orcs.thrower", 6, 2), at("orcs.brawler", 7, 2)],
    },
  },
  {
    ...{ id: "hedge-fire", map: "drill-thorns", practice: true },
    attacker: {
      faction: "demons",
      squads: [at("demons.spitter", 1, 2), at("demons.spitter", 1, 3), at("demons.imp", 2, 1)],
    },
    defender: {
      faction: "necromancers",
      squads: [
        at("necromancers.skeleton", 6, 1),
        at("necromancers.skeleton", 6, 2),
        at("necromancers.skeleton", 6, 3),
      ],
    },
  },
  {
    ...{ id: "murk", map: "drill-murk", practice: true, mist: { every: 2, sight: 2 } },
    attacker: {
      faction: "orcs",
      squads: [at("orcs.brawler", 0, 1), at("orcs.brawler", 0, 2), at("orcs.brawler", 0, 4)],
    },
    defender: {
      faction: "humans",
      squads: [at("humans.crossbow", 9, 1), at("humans.crossbow", 9, 4), at("humans.guard", 8, 2)],
    },
  },
  {
    ...{ id: "old-boards", map: "drill-boards", practice: true },
    attacker: {
      faction: "orcs",
      squads: [at("orcs.thrower", 1, 1), at("orcs.basher", 2, 2), at("orcs.thrower", 1, 3)],
    },
    defender: {
      faction: "necromancers",
      squads: [
        at("necromancers.skeleton", 6, 1),
        at("necromancers.skeleton", 6, 2),
        at("necromancers.skeleton", 6, 3),
        at("necromancers.reaper", 7, 2),
      ],
    },
  },
] satisfies BattleDef[];
