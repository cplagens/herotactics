// The Harbour League: people of the ports in oilskin, wool and iron.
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

const CLOTH = "#e8dcc0";
const NAVY = "#3b4a63";
const OILSKIN = "#d9a634";
const STEEL = "#b9bfc8";

/** A shaft in the right hand: what is above and below the hand. */
const shaft = (above: number, below: number, paint: Paint = WOOD, width = 0.9): PartDef =>
  limb("tool", paint, [0, 0, -below], [0, 0, above], width);

const beard = (paint: Paint, length = 4): PartDef[] => [
  ball("head", paint, [3.6, 0, 2.2], [3.6, 5, length], { front: 1.5 }),
];

/** The iron point of a harpoon with its two barbs. */
const barbs = (at: number): PartDef[] => [
  plate("tool", STEEL, [
    [0, 0, at + 7],
    [0, 2.8, at - 1.5],
    [0, 0, at + 0.5],
    [0, -2.8, at - 1.5],
  ]),
  plate("tool", STEEL, [
    [0, 0, at + 7],
    [2.8, 0, at - 1.5],
    [0, 0, at + 0.5],
    [-2.8, 0, at - 1.5],
  ]),
];

const dockhand: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [6, -50, 0], left: [-6, -55, 0] }),
  parts: [
    ...personParts({ coat: "faction", sleeves: CLOTH, legs: NAVY, boots: LEATHER, wide: 0.8 }),
    ...face(),
    ...beard("#7a4a2a", 3.2),
    // Woollen cap
    ball("head", NAVY, [-0.8, 0, 8.6], [6.9, 6.9, 5.2], { front: 0.5 }),
    ball("head", "faction", [-1.4, 0, 14], 1.9, { front: 1 }),
    // The lid of a barrel as a shield
    tube("shield", WOOD, [2, -1, -1], [3.6, -1.4, -1], 8, { front: 1 }),
    tube("shield", IRON, [3.6, -1.4, -1], [5.2, -1.8, -1], 2.4, { front: 1.6 }),
    // Cargo hook
    limb("tool", LEATHER, [-2.5, 0, 0], [3, 0, 0], 1.3),
    limb("tool", STEEL, [3, 0, 0], [9, 0, 1], 1),
    limb("tool", STEEL, [9, 0, 1], [11, 0, 5], 1),
    limb("tool", STEEL, [11, 0, 5], [7.5, 0, 7.5], [1, 0.4]),
  ],
  clips: personClips({ strike: swing }),
};

const pikeman: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [4, -35, 0], left: [-6, -45, 0], tool: [0, 35, 0] }),
  parts: [
    ...personParts({ coat: "faction", sleeves: "faction", legs: CLOTH, boots: LEATHER, wide: 0.8 }),
    // Breastplate and shoulders
    tube("body", STEEL, [0, 0, 2.5], [0, 0, 11], [6.9, 5.4], { front: 0.4 }),
    ...both((side) =>
      ball(side > 0 ? "armR" : "armL", STEEL, [0, side * 0.6, 0.6], [3.5, 3.3, 3], { front: 0.4 }),
    ),
    ...face(),
    // Helmet with a comb
    tube("head", STEEL, [0, 0, 8], [0, 0, 9.2], [9, 7.6], { front: 0.5 }),
    ball("head", STEEL, [0, 0, 9.6], [6.6, 6.4, 5.4], { front: 0.8 }),
    plate(
      "head",
      "faction",
      [
        [7, 0, 12],
        [4, 0, 18],
        [-4, 0, 18],
        [-7.5, 0, 11],
      ],
      { front: 2 },
    ),
    shaft(25, 13),
    plate("tool", STEEL, [
      [0, 0, 33],
      [0, 2.6, 26],
      [0, 0, 23],
      [0, -2.6, 26],
    ]),
    plate("tool", STEEL, [
      [0, 0, 33],
      [2.6, 0, 26],
      [0, 0, 23],
      [-2.6, 0, 26],
    ]),
    // A pennant below the point
    plate("tool", "faction", [
      [-0.8, 0, 22],
      [-10, 0, 19.5],
      [-0.8, 0, 16],
    ]),
  ],
  clips: personClips({ strike: thrust }),
};

/** Throws, and the rope brings it back. */
const hurl = {
  body: {
    0: { turn: [0, 0, 0] },
    20: { turn: [0, -16, 34] },
    35: { turn: [0, 20, -26] },
    60: { turn: [0, 14, -18] },
    100: { turn: [0, 0, 0] },
  },
  armR: {
    0: { turn: [0, 0, 0] },
    20: { turn: [10, -125, 0] },
    35: { turn: [0, -60, 0] },
    60: { turn: [0, -40, 0] },
    100: { turn: [0, 0, 0] },
  },
  tool: {
    0: { turn: [0, 0, 0] },
    20: { turn: [0, 200, 0] },
    35: { turn: [0, 130, 0] },
    60: { turn: [0, 100, 0] },
    100: { turn: [0, 0, 0] },
  },
  armL: {
    0: { turn: [0, 0, 0] },
    20: { turn: [0, -80, 0] },
    35: { turn: [0, 30, 0] },
    100: { turn: [0, 0, 0] },
  },
} as const;

const harpooner: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [6, -30, 0], left: [-14, -5, 0], tool: [6, 22, 0] }),
  parts: [
    ...personParts({ coat: OILSKIN, sleeves: OILSKIN, legs: NAVY, boots: INK, long: 3 }),
    ...face(),
    // Sou'wester: the brim falls low at the back
    tube("head", OILSKIN, [-1.6, 0, 7.2], [-0.4, 0, 10], [9.4, 6.6], { front: 0.6 }),
    ball("head", OILSKIN, [-0.4, 0, 10], [6.5, 6.4, 5], { front: 0.9 }),
    // Scarf and coil of rope
    tube("body", "faction", [0, 0, 9.4], [0, 0, 12.4], [6, 5.2], { front: 0.6 }),
    tube("shield", BONE, [0, -2.4, -2], [0, 0, -2], 4.4),
    tube("shield", LEATHER, [0, -3, -2], [0, -2.5, -2], 2, { front: 0.4 }),
    shaft(20, 12),
    ...barbs(20),
  ],
  clips: personClips({ strike: thrust, shoot: hurl }),
};

const whaler: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [8, -34, 0], left: [-16, -14, 0], tool: [6, 26, 0] }),
  parts: [
    ...personParts({ coat: NAVY, sleeves: NAVY, legs: LEATHER, boots: INK, long: 4, wide: 1.6 }),
    ...face(),
    ...beard("#e6e0d4", 5.6),
    // Collar of sealskin
    tube("body", "#8a7a68", [0, 0, 8.4], [0, 0, 12.4], [7.8, 6.4], { front: 0.6 }),
    // Broad hat with a band
    tube("head", INK, [0, 0, 8.6], [0, 0, 9.8], [11, 10], { front: 0.6 }),
    tube("head", "faction", [0, 0, 9.8], [0, 0, 12], [6.4, 6.1], { front: 1 }),
    tube("head", INK, [0, 0, 12], [0, 0, 16], [6, 5], { front: 1.4 }),
    // Spare harpoons on the back
    limb("body", WOOD, [-7, 5, -4], [-7.5, -7, 22], 0.8),
    limb("body", WOOD, [-7, -5, -4], [-7.5, 7, 22], 0.8),
    limb("body", STEEL, [-7.5, -7, 22], [-7.7, -8.6, 26], [1.6, 0.3]),
    limb("body", STEEL, [-7.5, 7, 22], [-7.7, 8.6, 26], [1.6, 0.3]),
    // Chain in the left hand
    ...[0, 1, 2].map((link) => ball("shield", IRON, [0.5, 0, -2.4 - link * 2.6], [1.5, 1.5, 1.7])),
    shaft(20, 12, WOOD, 1.1),
    ...barbs(20),
  ],
  clips: personClips({ strike: thrust, shoot: hurl }),
};

const gunner: FigureDef = {
  weapon: ["gun"],
  bones: {
    ...personBones({ right: [0, -52, -24], left: [0, -72, 34] }),
    gun: bone([5, 2, 5.5], "body", [0, 0, -4]),
  },
  parts: [
    ...personParts({ coat: CLOTH, sleeves: CLOTH, legs: "faction", boots: LEATHER }),
    tube("body", LEATHER, [0, 0, 0], [0, 0, 2.4], 6.6, { front: 0.4 }),
    ...face(),
    // Headscarf, its knot at the back
    ball("head", "faction", [-0.8, 0, 8.4], [6.8, 6.7, 5], { front: 0.6 }),
    limb("head", "faction", [-7, 0, 7], [-11, 2.5, 3], [1.8, 0.9]),
    limb("head", "faction", [-7, 0, 7], [-10.5, -2, 2], [1.8, 0.9]),
    // Powder keg
    tube("body", WOOD, [-7.6, 0, 0.5], [-7.6, 0, 10.5], 4.2),
    tube("body", IRON, [-7.6, 0, 2.4], [-7.6, 0, 3.8], 4.5, { front: 0.2 }),
    tube("body", IRON, [-7.6, 0, 7.2], [-7.6, 0, 8.6], 4.5, { front: 0.2 }),
    // Blunderbuss
    limb("gun", WOOD, [-6, 0, -1.6], [3, 0, 0], [2.2, 1.5], { front: 2 }),
    tube("gun", IRON, [2, 0, 0.4], [9, 0, 0.4], [1.8, 2], { front: 2 }),
    tube("gun", BRASS, [9, 0, 0.4], [13, 0, 0.4], [2, 4.4], { front: 2 }),
    tube("gun", INK, [13, 0, 0.4], [13.2, 0, 0.4], 3.2, { front: 2.2, bare: true }),
  ],
  clips: personClips(
    {
      strike: {
        body: {
          0: { turn: [0, 0, 0] },
          20: { turn: [0, -8, 30] },
          35: { turn: [0, 22, -20] },
          100: { turn: [0, 0, 0] },
        },
        gun: {
          0: { shift: [0, 0, 0] },
          20: { shift: [-3, 0, 0] },
          35: { shift: [6, 0, 0] },
          100: { shift: [0, 0, 0] },
        },
      },
      shoot: {
        root: {
          0: { shift: [0, 0, 0] },
          6: { shift: [-5, 0, 1] },
          35: { shift: [-3, 0, 0] },
          100: { shift: [0, 0, 0] },
        },
        body: {
          0: { turn: [0, 0, 0] },
          6: { turn: [0, -24, 0] },
          35: { turn: [0, -8, 0] },
          100: { turn: [0, 0, 0] },
        },
        gun: {
          0: { turn: [0, -10, 0] },
          6: { turn: [0, -34, 0] },
          40: { turn: [0, -12, 0] },
          100: { turn: [0, 0, 0] },
        },
      },
    },
    6,
  ),
};

const cannoneer: FigureDef = {
  weapon: ["gun"],
  bones: {
    ...personBones({ right: [10, -45, 0], left: [-10, -40, 0], tool: [0, 20, 0] }),
    root: bone([-6.5, 0, 0]),
    gun: bone([6.5, 0, 7]),
  },
  parts: [
    ...personParts({ coat: "faction", sleeves: "faction", legs: CLOTH, boots: INK, long: 3, wide: 0.6 }),
    ...face(),
    ...beard("#3a2c26", 2),
    // Three-cornered hat
    plate(
      "head",
      INK,
      [
        [10, 0, 9.5],
        [-7, 9.5, 11],
        [-7, -9.5, 11],
      ],
      { front: 1 },
    ),
    ball("head", INK, [-1, 0, 11], [6, 6, 4.6], { front: 1.4 }),
    ball("head", BRASS, [4, 0, 12], 1.3, { front: 2.5 }),
    // The rammer
    shaft(14, 9),
    tube("tool", BONE, [0, 0, 13], [0, 0, 18], 2.4),
    // Small ship's cannon
    box("gun", WOOD, [-1, 0, -2.6], [6, 3, 1.5]),
    ...both((side) =>
      tube("gun", LEATHER, [0.5, side * 3.4, -3.4], [0.5, side * 5, -3.4], 3.6, { front: 0.4 }),
    ),
    ...both((side) =>
      tube("gun", BRASS, [0.5, side * 5, -3.4], [0.5, side * 5.4, -3.4], 1.2, { front: 0.8, bare: true }),
    ),
    ball("gun", IRON, [-6, 0, 2.2], 3.6, { front: 1 }),
    tube("gun", IRON, [-6, 0, 2.2], [7, 0, 4.2], [4, 3.2], { front: 1.5 }),
    tube("gun", BRASS, [7, 0, 4.2], [9.4, 0, 4.6], [3.9, 3.9], { front: 1.6 }),
    tube("gun", INK, [9.4, 0, 4.6], [9.6, 0, 4.6], 2.4, { front: 1.8, bare: true }),
  ],
  clips: personClips({
    strike: swing,
    shoot: {
      gun: {
        0: { shift: [0, 0, 0], turn: [0, 0, 0] },
        6: { shift: [-5, 0, 1.5], turn: [0, -14, 0] },
        35: { shift: [-4, 0, 0], turn: [0, 0, 0] },
        100: { shift: [0, 0, 0] },
      },
      root: { 0: { shift: [0, 0, 0] }, 8: { shift: [-3, 0, 2] }, 100: { shift: [0, 0, 0] } },
      armL: {
        0: { turn: [0, 0, 0] },
        8: { turn: [-20, -110, 0] },
        60: { turn: [-20, -100, 0] },
        100: { turn: [0, 0, 0] },
      },
      body: { 0: { turn: [0, 0, 0] }, 8: { turn: [0, -14, 0] }, 100: { turn: [0, 0, 0] } },
    },
  }),
};

const doctor: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [4, -40, 0], left: [-8, -8, 0], tool: [0, 38, 0] }),
  parts: [
    ...personParts({ coat: "#4a4350", sleeves: "#4a4350", legs: INK, boots: INK, skin: LEATHER, long: 7 }),
    tube("body", "faction", [0, 0, 8.6], [0, 0, 12.4], [7.4, 4.6], { front: 0.6 }),
    // The mask with the beak, full of herbs
    ball("head", BONE, [0, 0, 6], [6.2, 6, 6.2]),
    limb("head", BONE, [4, 0, 5.4], [14, 0, 1.6], [3.4, 0.6], { front: 1.5 }),
    ...both((side) => ball("head", INK, [4.9, side * 3.2, 7.4], 1.6, { bare: true, front: 3 })),
    tube("head", INK, [0, 0, 9.4], [0, 0, 10.4], [10.4, 10], { front: 0.8 }),
    tube("head", INK, [0, 0, 10.4], [0, 0, 16], [6, 5.4], { front: 1.2 }),
    tube("head", "faction", [0, 0, 10.4], [0, 0, 12.2], 6.2, { front: 1.4 }),
    // Bag with a cross
    box("shield", LEATHER, [0, -1, -4], [4.6, 2, 3.4]),
    box("shield", BONE, [0, -3, -4], [2.4, 0.3, 0.8], { bare: true, front: 0.5 }),
    box("shield", BONE, [0, -3, -4], [0.8, 0.3, 2.4], { bare: true, front: 0.5 }),
    // Staff with a lantern
    shaft(15, 13, LEATHER),
    limb("tool", LEATHER, [0, 0, 15], [5, 0, 16], 0.8),
    tube("tool", "#f2c14e", [5, 0, 9.5], [5, 0, 13.6], 2.3),
    tube("tool", INK, [5, 0, 13.6], [5, 0, 15.4], [2.7, 0.6]),
  ],
  clips: personClips({ strike: swing, cast: raise }, 14),
};

const barber: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [4, -40, 0], left: [-8, -60, 0], tool: [0, 38, 0] }),
  parts: [
    ...personParts({ coat: "faction", sleeves: CLOTH, legs: NAVY, boots: INK, long: 2, wide: 1.6 }),
    // Apron
    plate(
      "body",
      "#f6f0e2",
      [
        [6.4, -4, 9],
        [6.4, 4, 9],
        [9.2, 5.4, -5],
        [9.2, -5.4, -5],
      ],
      { front: 1.5 },
    ),
    ...face(),
    // Bald on top, with a proud moustache
    ...both((side) => ball("head", "#3a2c26", [-1.4, side * 5.4, 6], [3.4, 2, 3.4])),
    ...both((side) =>
      limb("head", "#3a2c26", [6.8, side * 0.6, 3], [5.6, side * 5.4, 4.6], [1.5, 0.5], { front: 2 }),
    ),
    // The pole of the trade as a staff
    tube("tool", "#f6f0e2", [0, 0, -13], [0, 0, 18], 1.9),
    ...[-9, -3, 3, 9, 14].map((height) =>
      tube("tool", "faction", [0, 0, height], [0, 0, height + 2.4], 2, { front: 0.3, bare: true }),
    ),
    ball("tool", BRASS, [0, 0, 20], 3),
    // Razor
    limb("shield", LEATHER, [-1, 0, 0], [4, 0, 0], 1.2),
    plate("shield", STEEL, [
      [4, 0, -1.4],
      [12, 0, -1.4],
      [12, 0, 2.4],
      [4, 0, 1.6],
    ]),
  ],
  clips: personClips({ strike: swing, cast: raise }, 14),
};

const harbourmaster: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [22, -34, 0], left: [-26, 14, 0], tool: [-10, 34, 0] }),
  parts: [
    ...personParts({ coat: NAVY, sleeves: NAVY, legs: CLOTH, boots: INK, long: 5, wide: 1.4 }),
    // Cloak
    plate("body", "faction", [
      [-3, -6.5, 11],
      [-3, 6.5, 11],
      [-11, 9.5, -9],
      [-11, -9.5, -9],
    ]),
    ...both((side) => ball("body", BRASS, [0, side * 6.2, 11], [3.2, 3, 1.6], { front: 2 })),
    ...[1, 4.5, 8].map((height) =>
      ball("body", BRASS, [7.6 - height * 0.2, 0, height], 0.9, { front: 2, bare: true }),
    ),
    ...face(SKIN),
    ...beard("#d8d2c6", 4.6),
    // Bicorne with a cockade
    plate(
      "head",
      INK,
      [
        [2, -12, 8.5],
        [2.6, -5, 15],
        [2.6, 0, 17],
        [2.6, 5, 15],
        [2, 12, 8.5],
      ],
      { front: 3 },
    ),
    plate(
      "head",
      INK,
      [
        [-3, -12, 8.5],
        [-3, -5, 15],
        [-3, 0, 17],
        [-3, 5, 15],
        [-3, 12, 8.5],
      ],
      { front: 1 },
    ),
    ball("head", BRASS, [3.6, 0, 12.6], 1.9, { front: 4 }),
    // An anchor as a hammer
    shaft(19, 9, IRON, 1.3),
    limb("tool", IRON, [0, 0, 19], [0, 6, 15.5], [1.9, 1.5]),
    limb("tool", IRON, [0, 6, 15.5], [0, 9, 10], [1.6, 0.6]),
    limb("tool", IRON, [0, 0, 19], [0, -6, 15.5], [1.9, 1.5]),
    limb("tool", IRON, [0, -6, 15.5], [0, -9, 10], [1.6, 0.6]),
    limb("tool", WOOD, [0, -5, -5], [0, 5, -5], 1.2),
  ],
  clips: personClips({ strike: swing, cast: raise }),
};

export const leagueFigures = {
  "unit.league.dockhand": dockhand,
  "unit.league.pikeman": pikeman,
  "unit.league.harpooner": harpooner,
  "unit.league.whaler": whaler,
  "unit.league.gunner": gunner,
  "unit.league.cannoneer": cannoneer,
  "unit.league.doctor": doctor,
  "unit.league.barber": barber,
  "hero.league.harbourmaster": harbourmaster,
};
