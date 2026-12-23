// The Salt Order: monks in undyed wool with hoods, and the statues they wake. Everything they carry is white with salt.
import type { FigureDef, Paint, PartDef } from "../../../../src/story/figure.ts";
import { BONE, BRASS, ball, both, box, INK, IRON, LEATHER, limb, plate, SKIN, tube, WOOD } from "./build.ts";
import { face, personBones, personClips, personParts, raise, swing, thrust } from "./person.ts";

const SALT = "#fbf8f0";
const CRUST = "#dcd6c8";
const WOOL = "#cbbfa6";
const DUSK = "#574f5c";

/** A hood that leaves the face free, its tip falling to the back. */
const hood = (paint: Paint): PartDef[] => [
  ball("head", paint, [-1.8, 0, 7.4], [7, 7.6, 7.4]),
  limb("head", paint, [-5, 0, 11], [-11, 0, 8], [4, 1.2]),
  tube("body", paint, [0, 0, 8], [0, 0, 12.4], [8, 5.6], { front: 0.6 }),
];

/** The sash over robe and shoulder, in the colour of whoever leads. */
const sash = (front = 1.6): PartDef[] => [
  plate(
    "body",
    "faction",
    [
      [7.4, -2.6, 8],
      [7.4, 2.6, 8],
      [10.4, 3, -8],
      [10.4, -3, -8],
    ],
    { front },
  ),
];

const crystal = (bone: string, [x, y, z]: readonly [number, number, number], high: number): PartDef =>
  tube(bone, SALT, [x, y, z], [x * 1.25, y * 1.25, z + high], [high * 0.28, 0.2], { front: 1 });

// A statue that has learned to walk: square, no neck, no face but two hollows
const pillar: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [10, -18, 0], left: [-10, -8, 0], tool: [0, 60, 0] }),
  parts: [
    ...both((side) => box(side > 0 ? "legR" : "legL", CRUST, [0, side * 0.6, -5.5], [3.4, 2.9, 5.5])),
    box("body", SALT, [0, 0, 6], [5.2, 7.2, 7]),
    box("body", CRUST, [0, 0, -0.6], [5.6, 7.4, 1.6], { front: 0.6 }),
    plate(
      "body",
      "faction",
      [
        [5.6, -7.2, 13],
        [5.6, -3, 13],
        [5.6, 7.2, 1.6],
        [5.6, 3, 1.6],
      ],
      { front: 2 },
    ),
    box("head", SALT, [0, 0, 5.6], [5, 5, 5]),
    box("head", CRUST, [0.4, 0, 9.4], [5.6, 5.6, 1.4], { front: 0.6 }),
    ...both((side) => ball("head", INK, [5.2, side * 2.2, 5.6], [0.8, 1.2, 1.5], { bare: true, front: 2 })),
    crystal("head", [-1, -2, 10.6], 6),
    crystal("head", [1, 2, 10.6], 4.4),
    ...both((side) => box(side > 0 ? "armR" : "armL", CRUST, [0, side * 1.6, -0.6], [3.6, 3, 3])),
    ...both((side) =>
      limb(side > 0 ? "armR" : "armL", SALT, [0, side * 1.6, -2], [0.5, side * 1.6, -7], [2.8, 3.2]),
    ),
    crystal("armL", [-1, -2.6, 2], 5),
    // A broken column as a club
    tube("tool", CRUST, [0, 0, -4], [0, 0, 8], 1.8),
    tube("tool", SALT, [0, 0, 8], [0, 0, 18], [3.2, 4.2]),
    tube("tool", CRUST, [0, 0, 18], [0, 0, 20], 5),
  ],
  clips: personClips({ strike: swing }, 12),
};

const liner: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [6, -34, 0], left: [-8, -30, 0], tool: [0, 30, 0] }),
  parts: [
    ...personParts({ coat: WOOL, sleeves: WOOL, legs: DUSK, boots: LEATHER, long: 6, wide: 0.8 }),
    ...sash(),
    ...face(),
    ...hood("faction"),
    // The staff ends in a rake, for lines that hold
    limb("tool", WOOD, [0, 0, -13], [0, 0, 25], 1),
    limb("tool", IRON, [0, -6.4, 25], [0, 6.4, 25], 1.3, { front: 0.6 }),
    ...[-6, -2, 2, 6].map((y) => limb("tool", IRON, [0, y, 25], [2.4, y, 30], [1, 0.4], { front: 0.6 })),
    // A sack that trickles
    ball("shield", BONE, [1, -1, -4], [4.2, 3.8, 5]),
    tube("shield", LEATHER, [1, -1, 0], [1, -1, 1.4], 2.6, { front: 0.6 }),
    limb("shield", SALT, [3.4, -1.4, -8], [4.6, -1.4, -14], [1.2, 0.5], { bare: true, front: 1 }),
  ],
  clips: personClips({ strike: thrust, cast: raise }, 16),
};

/** Round above the head, then let go. */
const sling = {
  body: {
    0: { turn: [0, 0, 0] },
    20: { turn: [0, -10, 30] },
    35: { turn: [0, 18, -24] },
    60: { turn: [0, 12, -16] },
    100: { turn: [0, 0, 0] },
  },
  armR: {
    0: { turn: [0, 0, 0] },
    20: { turn: [14, -150, 0] },
    35: { turn: [0, -70, 0] },
    60: { turn: [0, -40, 0] },
    100: { turn: [0, 0, 0] },
  },
  tool: {
    0: { turn: [0, 0, 0] },
    10: { turn: [0, 0, 180] },
    20: { turn: [0, 40, 340] },
    35: { turn: [0, -70, 360] },
    60: { turn: [0, -30, 360] },
    100: { turn: [0, 0, 360] },
  },
  armL: {
    0: { turn: [0, 0, 0] },
    20: { turn: [0, -75, 0] },
    35: { turn: [0, 25, 0] },
    100: { turn: [0, 0, 0] },
  },
} as const;

const slinger: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [14, -70, 0], left: [-12, -20, 0] }),
  parts: [
    ...personParts({ coat: DUSK, sleeves: WOOL, legs: WOOL, boots: LEATHER, long: 1 }),
    ...face(),
    // A cloth against the glare, wound around the head
    ball("head", SALT, [-0.8, 0, 8.8], [6.9, 6.9, 5], { front: 0.6 }),
    tube("head", "faction", [0, 0, 8], [0, 0, 10], [7.4, 7.2], { front: 1 }),
    limb("head", SALT, [-6.6, 0, 8], [-10, 3, -2], [2.2, 1.2]),
    // Lumps of salt on the back
    tube("body", WOOD, [-7.4, 0, -1], [-7.8, 0, 9], [4, 5]),
    ...[-2, 2].map((y) => ball("body", SALT, [-7.8, y, 10.4], [2.8, 2.6, 2.4], { front: 1 })),
    ball("body", SALT, [-9, 0, 11.6], 2.4, { front: 1 }),
    limb("body", "faction", [4.8, -5, 10], [5.6, 5, 0], 1.3, { front: 1.6 }),
    // Sling with a lump in it
    limb("tool", LEATHER, [0, 0, 0], [1, 1.4, -10], 0.6),
    limb("tool", LEATHER, [0, 0, 0], [1, -1.4, -10], 0.6),
    ball("tool", SALT, [1, 0, -11.6], 3.2),
  ],
  clips: personClips({ strike: swing, shoot: sling }),
};

const ringer: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [8, -45, 0], left: [-8, -40, 0], tool: [0, 42, 0] }),
  parts: [
    ...personParts({ coat: SALT, sleeves: WOOL, legs: DUSK, boots: LEATHER, long: 7, wide: 0.6 }),
    ...sash(),
    // A shaved head with a ring of hair
    ...face(),
    tube("head", LEATHER, [-1.2, 0, 5.4], [-1.2, 0, 8.6], [6.9, 6.6], { front: 0.3 }),
    ball("head", SKIN, [-0.8, 0, 8.8], [5.6, 5.4, 4], { front: 0.6 }),
    tube("body", "faction", [0, 0, 9], [0, 0, 12.2], [7.6, 5], { front: 0.6 }),
    // The bell hangs from a crook
    limb("tool", WOOD, [0, 0, -13], [0, 0, 20], 1),
    limb("tool", WOOD, [0, 0, 20], [7, 0, 22], 1),
    tube("tool", BRASS, [7, 0, 11], [7, 0, 18], [4.6, 2.8], { front: 0.6 }),
    ball("tool", BRASS, [7, 0, 18], [2.8, 2.8, 2.4], { front: 0.8 }),
    ball("tool", INK, [7, 0, 10.2], 1.5, { front: 0.4 }),
    // The little hammer
    limb("shield", WOOD, [0, 0, -1], [5, 0, 1], 0.8),
    tube("shield", IRON, [5, -2.4, 1], [5, 2.4, 1], 1.6),
  ],
  clips: personClips({ strike: swing, cast: raise }, 14),
};

export const saltorderFigures = {
  "unit.saltorder.pillar": pillar,
  "unit.saltorder.liner": liner,
  "unit.saltorder.slinger": slinger,
  "unit.saltorder.ringer": ringer,
};
