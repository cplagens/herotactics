import type { MapDef } from "../../../src/story/types.ts";

// One small map per practice battle: nothing on it that does not belong to the lesson
export const practiceMaps = [
  // Open ground: room to stand on both sides of an enemy
  {
    id: "saltpan",
    legend: { s: "salt", a: "sand", r: "reef" },
    rows: [
      "r1 s0 s0 a0 s0 s0 r1",
      "s0 s0 a0 s0 s0 s0 s0",
      "s0 s0 s0 s0 a0 s0 s0",
      "s0 a0 s0 s0 s0 s0 s0",
      "r1 s0 s0 s0 a0 s0 r1",
    ],
  },
  // Dry and long: swimmers are slow here, so they get shot at on the way
  {
    id: "causeway",
    legend: { s: "salt", a: "sand", t: "trench" },
    rows: [
      "t0 t0 s0 s0 a0 s0 s0 t0 t0",
      "s0 s0 a0 s0 s0 s0 a0 s0 s0",
      "s0 a0 s0 s0 s0 a0 s0 s0 s0",
      "s0 s0 s0 a0 s0 s0 s0 s0 a0",
      "t0 t0 s0 s0 s0 a0 s0 t0 t0",
    ],
  },
  // The trench leaves two hexes open, exactly as many as there are dockhands
  {
    id: "breach",
    legend: { s: "salt", a: "sand", t: "trench", w: "shallows" },
    rows: [
      "s0 a0 s0 t0 w0 w0 s0 s0",
      "s0 s0 s0 t0 w0 w0 s0 s0",
      "s0 s0 a0 s0 s0 w0 w0 s0",
      "s0 a0 s0 s0 w0 w0 w0 s0",
      "s0 s0 s0 t0 w0 w0 s0 s0",
      "s0 s0 a0 t0 w0 s0 s0 s0",
    ],
  },
] satisfies MapDef[];
