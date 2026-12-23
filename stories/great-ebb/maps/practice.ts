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
  // A ridge to shoot from and coral to hide in, with open salt before them
  {
    id: "ridge",
    legend: { s: "salt", a: "sand", c: "coral", r: "reef" },
    rows: [
      "s0 s0 a1 s0 s0 a0 s0 s0 s0",
      "s0 a1 a2 s1 s0 s0 c0 s0 s0",
      "s0 a1 a2 a2 s1 s0 s0 c0 s0",
      "s0 a1 a2 s1 s0 s0 c0 s0 s0",
      "s0 s0 a1 s0 s0 s0 a0 s0 s0",
    ],
  },
  // Whoever crosses the ledge has a drop on both sides
  {
    id: "ledge",
    legend: { s: "salt", a: "sand", r: "reef" },
    rows: [
      "s0 s0 s0 s0 s0 s0 s0 s0",
      "s3 s3 s0 s0 s0 s0 s3 s3",
      "s3 a3 a3 s3 a3 s3 a3 s3",
      "s3 s3 s0 s0 s0 s0 s3 s3",
      "s0 s0 s0 s0 s0 s0 s0 s0",
    ],
  },
  // The only way through is narrow, so whoever comes has to come close together
  {
    id: "narrows",
    legend: { s: "salt", a: "sand", t: "trench", w: "shallows" },
    rows: [
      "s0 s0 a0 s0 t0 t0 s0 s0 s0",
      "s0 a0 s0 s0 t0 w0 s0 s0 s0",
      "s0 s0 s0 s0 s0 w0 w0 s0 s0",
      "s0 s0 a0 s0 s0 w0 s0 s0 s0",
      "s0 a0 s0 s0 t0 w0 w0 s0 s0",
      "s0 s0 s0 a0 t0 t0 s0 s0 s0",
    ],
  },
] satisfies MapDef[];
