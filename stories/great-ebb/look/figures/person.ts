// What everyone with two arms and two legs shares: bones, body and movements. Head-heavy like a game piece, so that
// faces and hats can be told apart on a phone.
import type {
  BoneDef,
  ClipDef,
  ClipName,
  FigureDef,
  Paint,
  PartDef,
  Vec,
} from "../../../../src/story/figure.ts";
import { ball, bone, both, clip, INK, limb, SKIN, type Track, tube } from "./build.ts";

/** Arms hang: for them the first turn says how far the hand goes to the right, not the shoulder's end. */
const hanging = ([lean, bow, turn]: Vec): Vec => [0 - lean, bow, turn];

/** Where the hand is, seen from the shoulder. */
const HAND: Vec = [0.5, 1.5, -7.5];

export type Stance = {
  /** How the arms are held at rest. */
  readonly right?: Vec;
  readonly left?: Vec;
  /** How the thing in the right hand is held. */
  readonly tool?: Vec;
};

export function personBones({
  right = [0, -25, 0],
  left = [0, -10, 0],
  tool = [0, 0, 0],
}: Stance): Record<string, BoneDef> {
  return {
    root: bone([0, 0, 0]),
    legL: bone([0, -3.2, 11], "root"),
    legR: bone([0, 3.2, 11], "root"),
    body: bone([0, 0, 11], "root"),
    // Chin up: they are seen from above
    head: bone([0, 0, 12], "body", [0, -14, 0]),
    armL: bone([0, -5.6, 9.5], "body", hanging(left)),
    armR: bone([0, 5.6, 9.5], "body", hanging(right)),
    tool: bone(HAND, "armR", tool),
    shield: bone([HAND[0], -HAND[1], HAND[2]], "armL"),
  };
}

export type Clothes = {
  readonly coat: Paint;
  readonly sleeves: Paint;
  readonly legs: Paint;
  readonly boots: Paint;
  readonly skin?: Paint;
  /** How far the coat falls: 0 to the belt, 8 to the boots. */
  readonly long?: number;
  readonly wide?: number;
};

export function personParts({
  coat,
  sleeves,
  legs,
  boots,
  skin = SKIN,
  long = 0,
  wide = 0,
}: Clothes): PartDef[] {
  return [
    ...both((side) => limb(side > 0 ? "legR" : "legL", legs, [0, 0, 0], [0, 0, -8], [2.8, 2.4])),
    ...both((side) => ball(side > 0 ? "legR" : "legL", boots, [1.2, 0, -9], [3.8, 2.5, 2.2])),
    tube("body", coat, [0, 0, -2 - long], [0, 0, 11], [6.4 + wide + long * 0.25, 4.6 + wide * 0.7]),
    ...both((side) =>
      limb(side > 0 ? "armR" : "armL", sleeves, [0, 0, 0], [HAND[0], side * HAND[1], -6.2], [2.7, 2.1]),
    ),
    ...both((side) => ball(side > 0 ? "armR" : "armL", skin, [HAND[0], side * HAND[1], HAND[2]], 2.3)),
  ];
}

export function face(skin: Paint = SKIN): PartDef[] {
  return [
    ball("head", skin, [0, 0, 6], [6.6, 6.4, 6.4]),
    ball("head", skin, [6.6, 0, 4.8], 1.3, { front: 1 }),
    ...both((side) => ball("head", INK, [5.9, side * 2.6, 6.6], [0.8, 0.9, 1.3], { bare: true, front: 1 })),
  ];
}

type Clips = FigureDef["clips"];
type Tracks = Readonly<Record<string, Track>>;

/** `clip` for tracks in which arms hang. */
const moves = (tracks: Tracks, duration?: number): ClipDef =>
  clip(
    Object.fromEntries(
      Object.entries(tracks).map(([name, track]) => [name, name.startsWith("arm") ? swapped(track) : track]),
    ),
    duration,
  );
const swapped = (track: Track): Track =>
  Object.fromEntries(
    Object.entries(track).map(([time, key]) => [time, key.turn ? { ...key, turn: hanging(key.turn) } : key]),
  );

const walk = (arms: number): ClipDef =>
  clip({
    root: {
      0: { shift: [0, 0, 0] },
      25: { shift: [0, 0, 2] },
      50: { shift: [0, 0, 0] },
      75: { shift: [0, 0, 2] },
      100: { shift: [0, 0, 0] },
    },
    legL: { 0: { turn: [0, -38, 0] }, 50: { turn: [0, 38, 0] }, 100: { turn: [0, -38, 0] } },
    legR: { 0: { turn: [0, 38, 0] }, 50: { turn: [0, -38, 0] }, 100: { turn: [0, 38, 0] } },
    body: { 0: { turn: [-3, 8, -5] }, 50: { turn: [3, 8, 5] }, 100: { turn: [-3, 8, -5] } },
    armL: { 0: { turn: [0, arms, 0] }, 50: { turn: [0, -arms, 0] }, 100: { turn: [0, arms, 0] } },
    armR: {
      0: { turn: [0, -arms / 2, 0] },
      50: { turn: [0, arms / 2, 0] },
      100: { turn: [0, -arms / 2, 0] },
    },
  });

/** Movements of the whole body. `strike` and the others come from how the unit fights. */
export function personClips(fight: Partial<Record<ClipName, Tracks>>, arms = 26): Clips {
  const own = Object.fromEntries(Object.entries(fight).map(([name, tracks]) => [name, moves(tracks)]));
  return {
    idle: moves(
      {
        body: { 0: { scale: [1, 1, 1] }, 50: { scale: [1.03, 1.03, 1.05] }, 100: { scale: [1, 1, 1] } },
        head: {
          0: { turn: [0, 0, 0] },
          30: { turn: [0, 0, 0] },
          45: { turn: [3, 2, 16] },
          60: { turn: [3, 2, 16] },
          75: { turn: [-2, 0, -8] },
          100: { turn: [0, 0, 0] },
        },
        armL: { 0: { turn: [0, 0, 0] }, 50: { turn: [-5, -6, 0] }, 100: { turn: [0, 0, 0] } },
        armR: { 0: { turn: [0, 0, 0] }, 50: { turn: [5, -4, 0] }, 100: { turn: [0, 0, 0] } },
      },
      2800,
    ),
    move: walk(arms),
    hurt: moves({
      root: { 0: { shift: [0, 0, 0] }, 20: { shift: [-3, 0, 1] }, 100: { shift: [0, 0, 0] } },
      body: { 0: { turn: [0, 0, 0] }, 20: { turn: [6, -24, 10] }, 100: { turn: [0, 0, 0] } },
      head: { 0: { turn: [0, 0, 0] }, 20: { turn: [-10, 22, 0] }, 100: { turn: [0, 0, 0] } },
      armL: { 0: { turn: [0, 0, 0] }, 20: { turn: [-40, -30, 0] }, 100: { turn: [0, 0, 0] } },
    }),
    fall: moves({
      root: {
        0: { turn: [0, 0, 0], shift: [0, 0, 0] },
        20: { turn: [0, -14, 0], shift: [-1, 0, 2] },
        60: { turn: [12, -88, 0], shift: [8, 0, 5] },
      },
      body: { 0: { turn: [0, 0, 0] }, 20: { turn: [0, -14, 0] }, 60: { turn: [0, 0, 0] } },
      armL: { 0: { turn: [0, 0, 0] }, 30: { turn: [-70, -60, 0] }, 60: { turn: [-80, 0, 0] } },
      armR: { 0: { turn: [0, 0, 0] }, 30: { turn: [70, -40, 0] }, 60: { turn: [70, 0, 0] } },
      legL: { 0: { turn: [0, 0, 0] }, 35: { turn: [0, -40, 0] }, 60: { turn: [-10, -8, 0] } },
    }),
    win: moves(
      {
        root: {
          0: { shift: [0, 0, 0] },
          25: { shift: [0, 0, 6] },
          50: { shift: [0, 0, 0] },
          75: { shift: [0, 0, 6] },
          100: { shift: [0, 0, 0] },
        },
        body: { 0: { turn: [-5, -6, 0] }, 50: { turn: [5, -6, 0] }, 100: { turn: [-5, -6, 0] } },
        head: { 0: { turn: [0, -12, 0] } },
        // What the hand holds stays upright
        tool: {
          0: { turn: [0, 115, 0] },
          25: { turn: [0, 135, 0] },
          50: { turn: [0, 115, 0] },
          75: { turn: [0, 135, 0] },
          100: { turn: [0, 115, 0] },
        },
        armL: {
          0: { turn: [-18, -150, 0] },
          25: { turn: [-30, -170, 0] },
          50: { turn: [-18, -150, 0] },
          75: { turn: [-30, -170, 0] },
          100: { turn: [-18, -150, 0] },
        },
        armR: {
          0: { turn: [12, -115, 0] },
          25: { turn: [16, -135, 0] },
          50: { turn: [12, -115, 0] },
          75: { turn: [16, -135, 0] },
          100: { turn: [12, -115, 0] },
        },
      },
      1100,
    ),
    lose: moves(
      {
        body: { 0: { turn: [0, 16, 0] }, 50: { turn: [0, 20, 0] }, 100: { turn: [0, 16, 0] } },
        head: { 0: { turn: [0, 28, -10] }, 50: { turn: [0, 28, 10] }, 100: { turn: [0, 28, -10] } },
      },
      3200,
    ),
    ...own,
  };
}

const REST = { turn: [0, 0, 0] } as const;

/** From above, with the whole body. Lands at 35. */
export const swing: Tracks = {
  body: {
    0: REST,
    20: { turn: [0, -12, 28] },
    35: { turn: [0, 22, -22] },
    55: { turn: [0, 18, -18] },
    100: REST,
  },
  armR: {
    0: REST,
    20: { turn: [10, -140, 0] },
    35: { turn: [0, -45, 0] },
    55: { turn: [0, -30, 0] },
    100: REST,
  },
  legR: { 0: REST, 35: { turn: [0, 24, 0] }, 100: REST },
  legL: { 0: REST, 35: { turn: [0, -24, 0] }, 100: REST },
};

/** For a shaft that stands upright at rest: comes down and stabs. */
export const thrust: Tracks = {
  body: {
    0: REST,
    20: { turn: [0, -4, 30] },
    35: { turn: [0, 18, -24] },
    55: { turn: [0, 14, -18] },
    100: REST,
  },
  armR: {
    0: REST,
    20: { turn: [0, 30, 0] },
    35: { turn: [0, -55, 0] },
    55: { turn: [0, -50, 0] },
    100: REST,
  },
  tool: {
    0: REST,
    20: { turn: [0, 58, 0] },
    35: { turn: [0, 135, 20] },
    55: { turn: [0, 130, 16] },
    100: REST,
  },
  legR: { 0: REST, 35: { turn: [0, 26, 0] }, 100: REST },
  legL: { 0: REST, 35: { turn: [0, -26, 0] }, 100: REST },
};

/** Lifts what it holds to the sky. */
export const raise: Tracks = {
  root: {
    0: { shift: [0, 0, 0] },
    30: { shift: [0, 0, 2.5] },
    60: { shift: [0, 0, 2.5] },
    100: { shift: [0, 0, 0] },
  },
  body: { 0: REST, 30: { turn: [0, -10, 0] }, 60: { turn: [0, -8, 0] }, 100: REST },
  head: { 0: REST, 30: { turn: [0, -14, 0] }, 60: { turn: [0, -14, 0] }, 100: REST },
  armR: { 0: REST, 30: { turn: [10, -110, 0] }, 60: { turn: [10, -105, 0] }, 100: REST },
  tool: { 0: REST, 30: { turn: [0, 95, 0] }, 60: { turn: [0, 90, 0] }, 100: REST },
  armL: { 0: REST, 30: { turn: [-20, -130, 0] }, 60: { turn: [-20, -125, 0] }, 100: REST },
};
