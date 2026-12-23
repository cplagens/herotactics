// The Salt Order: monks in undyed wool with hoods, and the statues they wake. Everything they carry is white with salt.
import type { FigureDef, Paint, PartDef } from "../../../../src/story/figure.ts";
import {
  BONE,
  BRASS,
  ball,
  bone,
  both,
  box,
  INK,
  IRON,
  LEATHER,
  limb,
  plate,
  SKIN,
  tube,
  WOOD,
} from "./build.ts";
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

// Twice as much statue: a gate that somebody has taught to walk
const monolith: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [14, -22, 0], left: [-14, -10, 0], tool: [0, 55, 0] }),
  parts: [
    ...both((side) => box(side > 0 ? "legR" : "legL", CRUST, [0, side * 1.4, -5.5], [4.2, 3.6, 5.5])),
    box("body", SALT, [0, 0, 7], [6.2, 9, 8]),
    box("body", CRUST, [0, 0, -0.6], [6.8, 9.4, 1.8], { front: 0.6 }),
    box("body", CRUST, [0, 0, 14.6], [7, 10.4, 1.4], { front: 0.8 }),
    // A door that nobody has opened yet
    box("body", "faction", [6.2, 0, 6], [0.4, 3.4, 5], { front: 2 }),
    tube("body", BRASS, [6.8, 1.8, 6], [7.4, 1.8, 6], 0.9, { front: 3, bare: true }),
    box("head", SALT, [0, 0, 7], [5, 5, 4.4]),
    box("head", "faction", [0, 0, 9.4], [5.3, 5.3, 1], { front: 0.6 }),
    ...both((side) => ball("head", INK, [5.2, side * 2.2, 6.4], [0.8, 1.2, 1.5], { bare: true, front: 2 })),
    crystal("head", [0, 0, 11], 9),
    crystal("head", [-1, -3, 11], 5.4),
    crystal("head", [-1, 3, 11], 5.4),
    ...both((side) => box(side > 0 ? "armR" : "armL", CRUST, [0, side * 4, 0], [4.2, 3.6, 3.8])),
    ...both((side) =>
      limb(side > 0 ? "armR" : "armL", SALT, [0, side * 4, -2], [0.5, side * 2, -7], [3.4, 3.8]),
    ),
    crystal("armL", [-1, -4.4, 3.4], 7),
    crystal("armR", [-1, 4.4, 3.4], 7),
    tube("tool", CRUST, [0, 0, -5], [0, 0, 9], 2),
    tube("tool", SALT, [0, 0, 9], [0, 0, 21], [4, 5.4]),
    tube("tool", CRUST, [0, 0, 21], [0, 0, 23.4], 6.2),
  ],
  clips: personClips({ strike: swing }, 10),
};

const warder: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [8, -36, 0], left: [-10, -44, 0], tool: [0, 32, 0] }),
  parts: [
    ...personParts({ coat: "faction", sleeves: WOOL, legs: DUSK, boots: LEATHER, long: 7, wide: 1.6 }),
    // A stole with the line on it
    plate(
      "body",
      SALT,
      [
        [8.4, -2, 9],
        [8.4, 2, 9],
        [11.6, 2.4, -8.6],
        [11.6, -2.4, -8.6],
      ],
      { front: 1.8 },
    ),
    ...face(),
    ...hood(SALT),
    // Rake with teeth on both sides
    limb("tool", WOOD, [0, 0, -13], [0, 0, 25], 1.1),
    limb("tool", IRON, [0, -8, 25], [0, 8, 25], 1.5, { front: 0.6 }),
    ...[-7.4, -3.7, 0, 3.7, 7.4].map((y) =>
      limb("tool", IRON, [0, y, 25], [2.6, y, 31], [1.1, 0.4], { front: 0.6 }),
    ),
    // Censer, and what falls out of it
    limb("shield", BRASS, [0, 0, 0], [1, 0, -5], 0.5),
    ball("shield", BRASS, [1, 0, -7.6], 3.2, { front: 0.6 }),
    limb("shield", SALT, [1, 0, -11], [1.6, 0, -16], [1.4, 0.5], { bare: true }),
  ],
  clips: personClips({ strike: thrust, cast: raise }, 16),
};

const brinecaster: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [14, -70, 0], left: [-12, -30, 0] }),
  parts: [
    ...personParts({ coat: LEATHER, sleeves: DUSK, legs: DUSK, boots: INK, long: 5, wide: 1.2 }),
    ...sash(),
    ...face(),
    // Mouth and nose behind a cloth, eyes behind glass
    ball("head", "faction", [2.4, 0, 3.4], [5.2, 5.6, 3.4], { front: 1 }),
    ...both((side) => tube("head", BRASS, [5, side * 2.6, 6.8], [7.4, side * 2.8, 6.8], 2, { front: 2 })),
    ...both((side) => ball("head", "#9fd0c4", [7.4, side * 2.8, 6.8], 1.3, { front: 3, bare: true })),
    ball("head", LEATHER, [-0.8, 0, 8.8], [6.9, 6.9, 5], { front: 0.6 }),
    // The cask of lye with its tap
    tube("body", WOOD, [-8.6, 0, -2], [-8.6, 0, 12], 5.4),
    ...[0.4, 8].map((high) =>
      tube("body", IRON, [-8.6, 0, high], [-8.6, 0, high + 1.6], 5.7, { front: 0.2 }),
    ),
    limb("body", "#9fd0c4", [-8.6, 0, 12], [-8.6, 0, 14], [4, 2.6], { front: 0.6 }),
    // A flask in the sling
    limb("tool", LEATHER, [0, 0, 0], [1, 1.4, -10], 0.6),
    limb("tool", LEATHER, [0, 0, 0], [1, -1.4, -10], 0.6),
    ball("tool", "#9fd0c4", [1, 0, -12], 3.4),
    tube("tool", BRASS, [1, 0, -9], [1, 0, -7.4], 1.6, { front: 0.6 }),
  ],
  clips: personClips({ strike: swing, shoot: sling }),
};

const bellwarden: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [10, -45, 0], left: [-12, -50, 0], tool: [0, 42, 0] }),
  parts: [
    ...personParts({ coat: SALT, sleeves: SALT, legs: DUSK, boots: LEATHER, long: 7, wide: 1.8 }),
    ...sash(1.8),
    ...face(),
    limb("head", BONE, [4.4, 0, 2.6], [5.4, 0, -4], [3.4, 1.2], { front: 1.5 }),
    // He wears the smaller bell
    tube("head", BRASS, [-0.4, 0, 7.4], [-0.4, 0, 14], [8.2, 5.4], { front: 0.8 }),
    ball("head", BRASS, [-0.4, 0, 14], [5.4, 5.4, 3.4], { front: 1 }),
    ball("head", "faction", [-0.4, 0, 18], 1.7, { front: 1.2 }),
    limb("tool", WOOD, [0, 0, -13], [0, 0, 23], 1.2),
    limb("tool", WOOD, [0, 0, 23], [8, 0, 25], 1.2),
    tube("tool", BRASS, [8, 0, 11], [8, 0, 20], [6, 3.8], { front: 0.6 }),
    ball("tool", BRASS, [8, 0, 20], [3.8, 3.8, 3], { front: 0.8 }),
    ball("tool", INK, [8, 0, 10], 1.9, { front: 0.4 }),
    // Round shield of salt
    tube("shield", SALT, [2, -1, -1], [3.8, -1.5, -1], 8.4, { front: 1 }),
    tube("shield", "faction", [3.8, -1.5, -1], [4.8, -1.8, -1], 3.4, { front: 1.6 }),
  ],
  clips: personClips({ strike: swing, cast: raise }, 14),
};

const abbess: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [20, -40, 0], left: [-20, -30, 0], tool: [-8, 40, 0] }),
  parts: [
    ...personParts({ coat: DUSK, sleeves: DUSK, legs: INK, boots: INK, long: 8, wide: 1.8 }),
    // Cope
    plate("body", "faction", [
      [-3, -7, 11.6],
      [-3, 7, 11.6],
      [-11.6, 10.6, -10],
      [-11.6, -10.6, -10],
    ]),
    ...both((side) => ball("body", SALT, [0, side * 6, 10.8], [4, 3.6, 2.2], { front: 2 })),
    ...sash(1.8),
    ball("body", BRASS, [8.6, 0, 7], 1.8, { front: 3 }),
    ...face(),
    // Veil and a crown that has grown by itself
    ball("head", SALT, [-1.8, 0, 7.4], [7, 7.4, 7.2]),
    plate("head", SALT, [
      [-5, -6.4, 8],
      [-5, 6.4, 8],
      [-10, 7.4, -6],
      [-10, -7.4, -6],
    ]),
    tube("head", "faction", [-1.2, 0, 10], [-1.2, 0, 12.4], [6.9, 6.2], { front: 0.8 }),
    crystal("head", [2.4, 0, 12.4], 9),
    ...both((side) => crystal("head", [0.4, side * 3.6, 12.4], 7)),
    ...both((side) => crystal("head", [-3.6, side * 3, 12.4], 5.4)),
    // Crozier of salt
    limb("tool", CRUST, [0, 0, -13], [0, 0, 20], 1.3),
    limb("tool", SALT, [0, 0, 20], [-2, 0, 27], [1.7, 1.6]),
    limb("tool", SALT, [-2, 0, 27], [4, 0, 30], 1.6),
    limb("tool", SALT, [4, 0, 30], [7.4, 0, 25.6], [1.6, 1.3]),
    limb("tool", SALT, [7.4, 0, 25.6], [4, 0, 23], [1.3, 0.8]),
    ball("tool", "faction", [2.4, 0, 26], 1.9, { front: 0.6 }),
  ],
  clips: personClips({ strike: swing, cast: raise }, 14),
};

/** Everything the person has, so much higher. */
const lifted = (bones: FigureDef["bones"], by: number): FigureDef["bones"] =>
  Object.fromEntries(
    Object.entries(bones).map(([name, def]) =>
      def.parent === "root" ? [name, { ...def, at: [def.at[0], def.at[1], def.at[2] + by] }] : [name, def],
    ),
  );

// Sits on a pillar with two short legs, which has got used to him
const stylite: FigureDef = {
  weapon: ["tool"],
  bones: {
    ...lifted(personBones({ right: [14, -70, 0], left: [-16, -30, 0] }), 13),
    legL: bone([0, -3.6, 6], "root"),
    legR: bone([0, 3.6, 6], "root"),
  },
  parts: [
    ...both((side) => box(side > 0 ? "legR" : "legL", CRUST, [0.6, 0, -3], [3, 2.6, 3])),
    tube("root", SALT, [0, 0, 5], [0, 0, 19], [6.4, 5.8]),
    tube("root", CRUST, [0, 0, 19], [0, 0, 21.4], [7.4, 8.4], { front: 0.4 }),
    tube("root", "faction", [0, 0, 9.6], [0, 0, 12], [6.5, 6.4], { front: 0.4 }),
    ...both((side) => ball("root", INK, [5.6, side * 2.2, 15.6], [0.9, 1.1, 1.4], { bare: true, front: 2 })),
    // Knees to both sides
    ...both((side) => limb("body", WOOL, [0, side * 2, -1], [5, side * 6.4, -0.4], [3, 2.4])),
    tube("body", WOOL, [0, 0, -2], [0, 0, 11], [7, 4.8]),
    limb("body", "faction", [4.8, -4.6, 10], [6.4, 4.6, 0], 1.4, { front: 1.6 }),
    ...both((side) => limb(side > 0 ? "armR" : "armL", WOOL, [0, 0, 0], [0.5, side * 1.5, -6.2], [2.7, 2.1])),
    ...both((side) => ball(side > 0 ? "armR" : "armL", SKIN, [0.5, side * 1.5, -7.5], 2.3)),
    ...face(),
    // Hair and beard of many years
    ball("head", SALT, [-1.6, 0, 8.4], [6.9, 7, 5.6], { front: 0.4 }),
    limb("head", SALT, [4.4, 0, 2.4], [7, 0, -8], [3.8, 1], { front: 1.5 }),
    limb("tool", LEATHER, [0, 0, 0], [1, 1.4, -10], 0.6),
    limb("tool", LEATHER, [0, 0, 0], [1, -1.4, -10], 0.6),
    ball("tool", SALT, [1, 0, -11.6], 3.4),
  ],
  clips: personClips({ strike: swing, shoot: sling, cast: raise }, 14),
};

export const saltorderFigures = {
  "unit.saltorder.pillar": pillar,
  "unit.saltorder.liner": liner,
  "unit.saltorder.slinger": slinger,
  "unit.saltorder.ringer": ringer,
  "unit.saltorder.monolith": monolith,
  "unit.saltorder.warder": warder,
  "unit.saltorder.brinecaster": brinecaster,
  "unit.saltorder.bellwarden": bellwarden,
  "hero.saltorder.abbess": abbess,
  "hero.saltorder.stylite": stylite,
};
