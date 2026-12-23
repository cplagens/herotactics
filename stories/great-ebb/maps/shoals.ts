import type { MapDef } from "../../../src/story/types.ts";

// Small map for the first scene: a trench splits it, with a ford of silt and shallows in the middle
export const shoals = {
  id: "shoals",
  legend: { s: "salt", a: "sand", c: "coral", r: "reef", i: "silt", w: "shallows", t: "trench" },
  rows: [
    "s1 s1 a1 a0 c0 t0 c0 a0 s0 s1 r2 r3",
    "s1 a1 a0 c0 t0 t0 c0 s0 s0 a1 r2 r2",
    "a1 a0 s0 c1 t0 i0 a0 s0 c1 c1 a1 r2",
    "a0 s0 s0 w0 i0 i0 w0 s0 c1 r2 a1 s1",
    "s1 a1 c1 s0 w0 i0 i0 w0 s0 c1 a0 s1",
    "r2 a1 c1 c1 s0 w0 t0 c0 s0 a0 a0 a1",
    "r2 r2 a1 s0 s0 c0 t0 t0 c0 a0 a1 s1",
    "r3 r2 s1 s0 a0 c0 t0 c0 a0 a1 s1 s1",
  ],
} satisfies MapDef;
