// The Deepfolk: the people of the sea, with fins, shells and lights of their own.
import type { BoneDef, ClipDef, FigureDef, Paint, PartDef, Vec } from "../../../../src/story/figure.ts";
import { ball, bone, both, clip, INK, limb, plate, sway, type Track, tenths, tube } from "./build.ts";
import { personBones, personClips, personParts, raise, thrust } from "./person.ts";

const SCALE = "#5fa39a";
const BELLY = "#cfe3c4";
const SHELL = "#e3b48c";
const CORAL = "#e07a5f";
const PEARL = "#f4efe4";
const GLOW = "#8ff0d8";
const KELP = "#4f7148";
const GOLD = "#dcb75a";
const VIOLET = "#8d7ab8";
const STORM = "#33436b";

const eyes = (at: Vec, size: number, glow: Paint = PEARL): PartDef[] => [
  ...both((side) => ball("head", glow, [at[0], side * at[1], at[2]], size, { front: 1 })),
  ...both((side) =>
    ball("head", INK, [at[0] + size * 0.7, side * (at[1] + size * 0.35), at[2] + size * 0.2], size * 0.6, {
      bare: true,
      front: 2.5,
    }),
  ),
];

/** Fish head with a crest. */
const fishHead = (skin: Paint, crest: Paint): PartDef[] => [
  ball("head", skin, [0, 0, 6], [6.8, 6, 6.2]),
  ball("head", BELLY, [4.2, 0, 3.4], [4.2, 4.2, 2.8], { front: 0.8 }),
  ...eyes([3.4, 4.6, 8], 2.1),
  plate(
    "head",
    crest,
    [
      [5, 0, 11],
      [2, 0, 18],
      [-3, 0, 16.5],
      [-5, 0, 18.5],
      [-7, 0, 13],
      [-11, 0, 12],
      [-7, 0, 4],
    ],
    { front: 0.6 },
  ),
  ...both((side) =>
    plate("head", crest, [
      [0, side * 5.4, 7],
      [-6, side * 10, 9.5],
      [-5, side * 9, 5],
      [-2, side * 5.4, 3],
    ]),
  ),
];

const trident = (above: number, below: number, metal: Paint): PartDef[] => [
  limb("tool", KELP, [0, 0, -below], [0, 0, above], 0.9),
  limb("tool", metal, [0, -3.4, above], [0, 3.4, above], 0.9),
  ...[-3.4, 0, 3.4].map((side) =>
    limb("tool", metal, [0, side, above], [0, side, above + (side === 0 ? 9 : 7)], [1, 0.3]),
  ),
];

const tail: PartDef[] = [
  limb("body", SCALE, [-4, 0, -1], [-10, 0, -5.5], [3, 1.4]),
  plate("body", "faction", [
    [-9, 0, -5],
    [-15, 0, 0],
    [-13, 0, -5.5],
    [-15, 0, -10],
  ]),
];

const guardClips = personClips({ strike: thrust, cast: raise });

const tideguard: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [6, -34, 0], left: [-8, -55, 0], tool: [4, 30, 0] }),
  parts: [
    ...personParts({ coat: "faction", sleeves: SCALE, legs: SCALE, boots: SCALE, skin: SCALE }),
    tube("body", GOLD, [0, 0, 0], [0, 0, 2], 6.6, { front: 0.4 }),
    ...tail,
    ...fishHead(SCALE, "faction"),
    // Scallop as a shield
    ball("shield", SHELL, [3, -1, 0], [2, 7, 7], { front: 1 }),
    ball("shield", CORAL, [4.6, -1, 0], [1.4, 4, 4], { front: 1.6 }),
    ball("shield", PEARL, [5.8, -1, 0], 1.5, { front: 2.4 }),
    ...trident(17, 12, GOLD),
  ],
  clips: guardClips,
};

const shellguard: FigureDef = {
  weapon: ["tool"],
  bones: personBones({ right: [10, -44, 0], left: [-10, -62, 0], tool: [4, 40, 0] }),
  parts: [
    ...personParts({ coat: BELLY, sleeves: KELP, legs: KELP, boots: KELP, skin: KELP, wide: 1.8 }),
    tube("body", "faction", [0, 0, -1], [0, 0, 2.6], 8.4, { front: 0.4 }),
    // Turtle: the shell covers the back and stands above the shoulders
    ball("body", SHELL, [-5.4, 0, 5.5], [6.6, 11, 12]),
    ball("body", "#b98458", [-9, 0, 5.5], [4.6, 7.6, 8.6], { front: 0.2 }),
    ball("body", "faction", [-12, 0, 5.5], [2.6, 3.8, 4.4], { front: 0.4 }),
    ball("head", KELP, [2, 0, 5], [6.4, 5.4, 5.2]),
    ball("head", BELLY, [6.6, 0, 3.2], [3, 3.4, 2.2], { front: 0.8 }),
    ...eyes([5, 3.6, 7.4], 1.7),
    // A big claw as a shield
    ball("shield", CORAL, [3, 0, 0], [4, 5.4, 6.4], { front: 1 }),
    limb("shield", CORAL, [4, -2.6, 4], [7, -1.6, 11], [2.8, 0.8], { front: 1.2 }),
    limb("shield", CORAL, [4, 2.6, 4], [7, 1.6, 10], [2.2, 0.7], { front: 1.2 }),
    ...trident(16, 12, GOLD),
  ],
  clips: guardClips,
};

const REST = { turn: [0, 0, 0] } as const;

/** Rears up from a coil; the movements run through its body like a wave. */
function eelFigure(skin: Paint, belly: Paint, more: readonly PartDef[]): FigureDef {
  const wave = (turn: Vec, duration?: number): ClipDef =>
    clip(
      {
        low: sway(turn),
        middle: sway(turn, 18),
        head: sway([-turn[0], turn[1], -turn[2]], 36),
        tail: sway([0, 0, turn[2] * 2 + 10], 10),
      },
      duration,
    );
  return {
    weapon: ["head"],
    bones: {
      root: bone([0, 0, 0]),
      tail: bone([-4, 0, 3.4], "root"),
      low: bone([-3, 0, 5], "root", [0, -16, 0]),
      middle: bone([0, 0, 10], "low", [0, 6, 0]),
      head: bone([0, 0, 11], "middle", [0, 4, 0]),
    },
    parts: [
      // The coil on the ground
      ball("root", skin, [-1, 0, 3.6], [10.5, 10.5, 3.8], { front: -3 }),
      ball("root", "faction", [-1, 0, 6.4], [6.4, 6.4, 2], { front: -2 }),
      limb("tail", skin, [-3, 5, 0], [-9, 9, 0.5], [2.8, 1.2]),
      plate("tail", "faction", [
        [-8, 8, 0.5],
        [-15, 11, 4],
        [-13.5, 13, -2],
      ]),
      limb("low", skin, [0, 0, -2], [0, 0, 10], [5.6, 4.9]),
      limb("low", belly, [2.6, 0, 0], [2.4, 0, 10], [3.6, 3.2], { front: 0.8 }),
      limb("middle", skin, [0, 0, 0], [0, 0, 10], [4.9, 4.5]),
      limb("middle", belly, [2.2, 0, 0], [2, 0, 9], [3.2, 2.9], { front: 0.8 }),
      // Fin along the back
      plate("low", "faction", [
        [-4, 0, -2],
        [-10, 0, 3],
        [-9.5, 0, 10],
        [-4, 0, 11],
      ]),
      plate("middle", "faction", [
        [-4, 0, 0],
        [-9.5, 0, 2],
        [-9, 0, 12],
        [-3, 0, 14],
      ]),
      // Head with open jaws
      ball("head", skin, [0.5, 0, 3], [5.8, 5.2, 5]),
      limb("head", skin, [2, 0, 4], [10, 0, 4.4], [4, 2.3], { front: 0.6 }),
      limb("head", belly, [2, 0, 0.6], [8.4, 0, -1.4], [2.6, 1.6], { front: 0.2 }),
      ...both((side) =>
        limb("head", PEARL, [8.6, side * 1.4, 2.6], [8.8, side * 1.4, 0.4], [0.8, 0.2], { front: 1 }),
      ),
      ...eyes([4, 3.8, 6], 1.7, "#f2d45c"),
      ...more,
    ],
    clips: {
      idle: wave([7, 3, 8], 2600),
      move: wave([10, 4, 18]),
      strike: clip({
        root: {
          0: { shift: [0, 0, 0] },
          20: { shift: [-3, 0, 0] },
          35: { shift: [5, 0, 0] },
          100: { shift: [0, 0, 0] },
        },
        low: {
          0: REST,
          20: { turn: [0, -22, 0] },
          35: { turn: [0, 48, 0] },
          55: { turn: [0, 40, 0] },
          100: REST,
        },
        middle: {
          0: REST,
          20: { turn: [0, -22, 0] },
          35: { turn: [0, 34, 0] },
          55: { turn: [0, 26, 0] },
          100: REST,
        },
        head: {
          0: REST,
          20: { turn: [0, 30, 0] },
          35: { turn: [0, -52, 0] },
          45: { turn: [0, -52, 24] },
          55: { turn: [0, -46, -24] },
          100: REST,
        },
      }),
      hurt: clip({
        low: { 0: REST, 20: { turn: [10, -26, 0] }, 100: REST },
        middle: { 0: REST, 25: { turn: [-22, -20, 0] }, 100: REST },
        head: { 0: REST, 25: { turn: [0, -24, 20] }, 100: REST },
      }),
      fall: clip({
        root: { 0: { shift: [0, 0, 0] }, 60: { shift: [0, -3, -1] } },
        low: { 0: REST, 20: { turn: [0, -20, 0] }, 60: { turn: [68, 0, 0], shift: [0, 0, -1] } },
        middle: { 0: REST, 20: { turn: [0, -20, 0] }, 60: { turn: [26, 10, 0] } },
        head: { 0: REST, 20: { turn: [0, -30, 0] }, 60: { turn: [16, 14, 20] } },
      }),
      win: clip(
        {
          root: { 0: { shift: [0, 0, 0] }, 50: { shift: [0, 0, 5] }, 100: { shift: [0, 0, 0] } },
          low: sway([14, 0, 0]),
          middle: sway([-18, 0, 0], 10),
          head: { 0: { turn: [-10, -30, 0] }, 50: { turn: [10, -30, 0] }, 100: { turn: [-10, -30, 0] } },
        },
        1100,
      ),
      lose: clip(
        {
          low: { 0: { turn: [0, 20, 0] } },
          middle: { 0: { turn: [0, 32, 0] } },
          head: { 0: { turn: [0, 24, -8] }, 50: { turn: [0, 24, 8] }, 100: { turn: [0, 24, -8] } },
        },
        3200,
      ),
    },
  };
}

const eel = eelFigure("#7d9a4e", "#e6dfa8", []);
const bolt = (name: string, side: 1 | -1, low: number): PartDef =>
  plate(
    name,
    "#ffe066",
    [
      [1, side * 5.2, low],
      [-1.6, side * 5.2, low + 4.4],
      [0.4, side * 5.4, low + 4],
      [-1, side * 5.2, low + 8.6],
      [2.4, side * 5.2, low + 3],
      [0.4, side * 5.4, low + 3.2],
    ],
    { bare: true, front: 2.5 },
  );
const stormeel = eelFigure(STORM, "#a9c3e0", [
  ...both((side) => bolt("low", side, 0)),
  ...both((side) => bolt("middle", side, 0)),
  // Horns that carry the lightning
  ...both((side) => limb("head", "#ffe066", [-1, side * 3, 6.6], [-6, side * 6, 14], [1.6, 0.4])),
  ...both((side) => limb("head", STORM, [8, side * 2, 2], [10, side * 7, -3], [0.9, 0.3])),
]);

/** Upper body on a fish tail that lies in a coil. */
function singerFigure(
  { skin, robe, hair }: { skin: Paint; robe: Paint; hair: Paint },
  bones: Readonly<Record<string, BoneDef>>,
  more: readonly PartDef[],
  shoot: Readonly<Record<string, Track>>,
): FigureDef {
  const glide = clip({
    root: sway([5, 0, 6]),
    body: { 0: { turn: [0, 10, 0] } },
    hair: { 0: { turn: [0, -16, 0] }, 50: { turn: [6, -26, 0] }, 100: { turn: [0, -16, 0] } },
    fin: sway([0, 14, 30]),
  });
  const clips = personClips({ shoot, cast: raise, strike: shoot });
  return {
    weapon: ["tool", "horn"].filter((name) => name in bones),
    bones: {
      ...bones,
      hair: bone([-4, 0, 8], "head"),
      fin: bone([-8, 0, 4], "root"),
    },
    parts: [
      ball("root", robe, [0, 0, 4], [9, 9, 4.2], { front: -3 }),
      limb("root", robe, [0, 0, 5], [0, 0, 11], [7, 5.4]),
      limb("fin", robe, [3, 4, 0], [-4, 1, 1.5], [3.4, 1.8]),
      plate("fin", "faction", [
        [-3, 1, 1],
        [-9, -5, 6],
        [-8, 0, 3.4],
        [-10, 6, 6],
      ]),
      tube("body", "faction", [0, 0, -2], [0, 0, 11], [5.8, 4.4]),
      tube("body", GOLD, [0, 0, -1], [0, 0, 0.8], 6, { front: 0.4 }),
      ...both((side) => limb(side > 0 ? "armR" : "armL", skin, [0, 0, 0], [0.5, side * 1.5, -7], [2.4, 1.9])),
      ball("head", skin, [0, 0, 6], [6, 5.8, 6.2]),
      ...eyes([4.6, 2.5, 6.4], 1.4),
      ball("head", hair, [-2, 0, 8.4], [6, 6.6, 5.6], { front: 0.4 }),
      limb("hair", hair, [-1, 0, 0], [-4, 0, -13], [4.8, 2.4]),
      ...both((side) => limb("hair", hair, [1, side * 3.4, 0], [-2.4, side * 5, -11], [3, 1.4])),
      ...both((side) =>
        plate("head", "faction", [
          [0, side * 5.4, 8],
          [-4, side * 10.5, 11.5],
          [-4, side * 9.5, 6.5],
          [-1, side * 5.4, 4.6],
        ]),
      ),
      ...more,
    ],
    clips: { ...clips, move: glide },
  };
}

const blow = {
  body: { 0: REST, 15: { turn: [0, -18, 0] }, 35: { turn: [0, 14, 0] }, 100: REST },
  head: { 0: REST, 15: { turn: [0, -8, 0] }, 35: { turn: [0, 6, 0] }, 100: REST },
  horn: {
    0: { scale: [1, 1, 1] },
    15: { scale: [1, 1, 1] },
    30: { scale: [1.2, 1.35, 1.35] },
    60: { scale: [1, 1, 1] },
  },
  hair: { 0: REST, 35: { turn: [0, -30, 0] }, 100: REST },
} as const;

const singer = singerFigure(
  { skin: "#a8cdb8", robe: SCALE, hair: CORAL },
  {
    ...personBones({ right: [-6, -112, -26], left: [6, -100, 30] }),
    horn: bone([5.6, 0, 16], "body", [0, -14, 0]),
  },
  [
    // The horn: a long shell at the mouth
    limb("horn", SHELL, [0, 0, 0], [6, 0, 1], [1.2, 2.4], { front: 3 }),
    tube("horn", SHELL, [6, 0, 1], [13, 0, 3.4], [2.4, 5.4], { front: 3 }),
    tube("horn", CORAL, [13, 0, 3.4], [13.2, 0, 3.5], 4, { front: 3.4, bare: true }),
  ],
  blow,
);

const beckon = {
  body: { 0: REST, 20: { turn: [0, -14, 20] }, 35: { turn: [0, 14, -14] }, 100: REST },
  armR: { 0: REST, 20: { turn: [0, -60, 0] }, 35: { turn: [0, -50, 0] }, 100: REST },
  tool: { 0: REST, 20: { turn: [0, 20, 0] }, 35: { turn: [0, 95, 0] }, 60: { turn: [0, 90, 0] }, 100: REST },
  armL: { 0: REST, 20: { turn: [0, -40, 0] }, 35: { turn: [0, -100, 0] }, 100: REST },
} as const;

const tidecaller = singerFigure(
  { skin: "#a8cdb8", robe: "#2f6f86", hair: PEARL },
  personBones({ right: [10, -36, 0], left: [-24, -40, 0], tool: [4, 34, 0] }),
  [
    // Crown of coral
    ...[-4, 0, 4].map((side) =>
      limb("head", CORAL, [1, side, 11.6], [0, side * 1.7, side === 0 ? 19 : 17], [1.5, 0.6], { front: 1 }),
    ),
    // Staff that ends in a wave
    limb("tool", GOLD, [0, 0, -14], [0, 0, 16], 0.9),
    limb("tool", "#7fc4d6", [0, 0, 15], [-3.4, 0, 20], [1.6, 2.2]),
    limb("tool", "#7fc4d6", [-3.4, 0, 20], [1, 0, 24.5], 2.2),
    limb("tool", "#7fc4d6", [1, 0, 24.5], [5.6, 0, 21.6], [2.2, 0.8]),
    ball("tool", PEARL, [0.8, 0, 20], 1.7, { front: 1 }),
  ],
  beckon,
);

/** Floats: a bell that beats, and arms that trail behind. */
function jellyFigure(
  { bell, rim, arms, size }: { bell: Paint; rim: Paint; arms: number; size: number },
  more: readonly PartDef[],
): FigureDef {
  const names = Array.from({ length: arms }, (_, index) => `arm${index}`);
  const places = names.map((_, index): Vec => {
    const angle = ((index + 0.5) * 2 * Math.PI) / arms;
    return [tenths(Math.cos(angle) * 6), tenths(Math.sin(angle) * 6), 0];
  });
  const everyArm = (track: (index: number) => Track) =>
    Object.fromEntries(
      names.flatMap((name, index) => [
        [name, track(index)],
        [`${name}b`, track(index + 2)],
      ]),
    );
  const beat = (lift: number, duration?: number): ClipDef =>
    clip(
      {
        root: { 0: { shift: [0, 0, 0] }, 45: { shift: [0, 0, lift] }, 100: { shift: [0, 0, 0] } },
        bell: {
          0: { scale: [1.05, 1.05, 0.93] },
          30: { scale: [0.88, 0.88, 1.14] },
          100: { scale: [1.05, 1.05, 0.93] },
        },
        ...everyArm((index) => sway([12, 12, 0], index * 17)),
      },
      duration,
    );
  const reach = (turn: number): Readonly<Record<string, Track>> => ({
    root: {
      0: { shift: [0, 0, 0], turn: [0, 0, 0] },
      20: { shift: [-4, 0, 4], turn: [0, -26, 0] },
      35: { shift: [5, 0, 1], turn: [0, 24, 0] },
      100: { shift: [0, 0, 0], turn: [0, 0, 0] },
    },
    ...everyArm(() => ({
      0: REST,
      20: { turn: [0, 24, 0] },
      35: { turn: [0, turn, 0] },
      60: { turn: [0, turn, 0] },
      100: REST,
    })),
  });
  return {
    weapon: names,
    bones: {
      root: bone([0, 0, 22]),
      bell: bone([0, 0, 0], "root"),
      ...Object.fromEntries(
        names.flatMap((name, index) => [
          [name, bone(places[index] as Vec, "root")],
          [`${name}b`, bone([0, 0, -8.5], name)],
        ]),
      ),
    },
    parts: [
      ...names.flatMap((name, index) => {
        const paint = index % 2 === 0 ? rim : "faction";
        return [
          limb(name, paint, [0, 0, 0], [0, 0, -8.5], [1.9, 1.5]),
          limb(`${name}b`, paint, [0, 0, 0], [0, 0, -8.5], [1.5, 0.5]),
        ];
      }),
      tube("bell", "faction", [0, 0, -2.6], [0, 0, 1], [size + 1.4, size + 0.2], { front: 2 }),
      ball("bell", bell, [0, 0, 1.6], [size, size, size * 0.86], { front: 4 }),
      ...both((side) => ball("bell", PEARL, [size * 0.86, side * 3.4, 3.4], 1.9, { front: 6 })),
      ...both((side) =>
        ball("bell", INK, [size * 0.86 + 1.5, side * 3.7, 3.7], 1.1, { front: 7, bare: true }),
      ),
      ...more,
    ],
    clips: {
      idle: beat(3, 2400),
      move: beat(4),
      strike: clip(reach(-70)),
      cast: clip(reach(-95)),
      hurt: clip({
        root: {
          0: { shift: [0, 0, 0], turn: [0, 0, 0] },
          20: { shift: [-4, 0, 3], turn: [14, -28, 0] },
          100: { shift: [0, 0, 0], turn: [0, 0, 0] },
        },
        bell: { 0: { scale: [1, 1, 1] }, 20: { scale: [1.2, 1.2, 0.7] }, 100: { scale: [1, 1, 1] } },
      }),
      fall: clip({
        root: {
          0: { shift: [0, 0, 0], turn: [0, 0, 0] },
          20: { shift: [0, 0, 4], turn: [10, 0, 0] },
          60: { shift: [0, 0, -19], turn: [10, 8, 0] },
        },
        bell: { 0: { scale: [1, 1, 1] }, 60: { scale: [1.3, 1.3, 0.45] } },
        ...everyArm((index) => ({
          0: REST,
          60: { turn: [index % 2 === 0 ? 85 : -85, index < 3 ? 60 : -60, 0] },
        })),
      }),
      win: clip(
        {
          root: {
            0: { shift: [0, 0, 0], turn: [0, 0, 0] },
            50: { shift: [0, 0, 7], turn: [0, 0, 180] },
            100: { shift: [0, 0, 0], turn: [0, 0, 360] },
          },
          bell: {
            0: { scale: [1.1, 1.1, 0.88] },
            40: { scale: [0.86, 0.86, 1.18] },
            100: { scale: [1.1, 1.1, 0.88] },
          },
          ...everyArm((index) => sway([28, 28, 0], index * 17)),
        },
        1500,
      ),
      lose: clip(
        {
          root: { 0: { shift: [0, 0, -6] }, 50: { shift: [0, 0, -5] }, 100: { shift: [0, 0, -6] } },
          bell: { 0: { scale: [1.12, 1.12, 0.8] } },
          ...everyArm((index) => ({ 0: { turn: [index % 2 === 0 ? 30 : -30, 10, 0] } })),
        },
        3200,
      ),
    },
  };
}

const jellyfish = jellyFigure({ bell: "#d79ac0", rim: "#f0cfe0", arms: 6, size: 9.4 }, [
  ball("bell", "#f0cfe0", [-1.5, 0, 9.2], [4.5, 4.5, 1.6], { front: 6, bare: true }),
]);

const drifter = jellyFigure({ bell: VIOLET, rim: "#c9b8ea", arms: 7, size: 10.6 }, [
  // The sail of a man-of-war
  plate(
    "bell",
    CORAL,
    [
      [9, 0, 7.5],
      [5, 0, 15.5],
      [0, 0, 18],
      [-6, 0, 16],
      [-10, 0, 6.5],
    ],
    { front: 6 },
  ),
  ...[-4, 0.5, 5].map((at) =>
    limb("bell", PEARL, [at, 0, 11], [at * 0.8, 0, 15], 0.5, { front: 7.5, bare: true }),
  ),
]);

const oracle: FigureDef = {
  weapon: ["pearl"],
  bones: {
    ...personBones({ right: [22, -78, 0], left: [-22, -78, 0] }),
    // Between the hands, held by nothing
    pearl: bone([12, 0, 5], "body"),
    veil: bone([-3, 0, 8], "head"),
  },
  parts: [
    // A robe that ends in arms like those of an octopus
    ...[0, 60, 120, 180, 240, 300].map((angle) => {
      const [f, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
      const out = (far: number) => [tenths(f * far), tenths(s * far)] as const;
      return limb("root", VIOLET, [...out(4), 5], [...out(11.5), 1.6], [3, 1.3], { front: -2 });
    }),
    tube("body", "faction", [0, 0, -8], [0, 0, 11], [8.4, 4.8]),
    tube("body", GOLD, [0, 0, -0.6], [0, 0, 1.4], 7.1, { front: 0.4 }),
    ...both((side) =>
      limb(side > 0 ? "armR" : "armL", VIOLET, [0, 0, 0], [0.5, side * 1.5, -7.5], [2.6, 1.6]),
    ),
    // Head with a long mantle and a third eye
    ball("head", VIOLET, [0, 0, 6], [6.2, 6, 6]),
    ball("veil", VIOLET, [-2.4, 0, 4], [7, 6.4, 7], { front: -0.5 }),
    ...eyes([4.8, 2.9, 5.2], 1.6, GLOW),
    ball("head", GLOW, [5.4, 0, 9], 1.5, { front: 3 }),
    tube("head", GOLD, [-1.4, 0, 10], [-2, 0, 12.4], [6.6, 6.2], { front: 1 }),
    ...[-5, -2.4, 2.4, 5].map((side) =>
      limb(
        "head",
        GOLD,
        [1.4 - Math.abs(side) * 0.3, side, 12],
        [1 - Math.abs(side) * 0.3, side * 1.25, 17],
        [1.1, 0.4],
        {
          front: 1.6,
        },
      ),
    ),
    ball("pearl", GLOW, [0, 0, 0], 3.6, { front: 1 }),
    ball("pearl", PEARL, [0.6, -0.8, 1.2], 1.2, { front: 4.5, bare: true }),
  ],
  clips: (() => {
    const sent = {
      body: { 0: REST, 20: { turn: [0, -16, 0] }, 35: { turn: [0, 14, 0] }, 100: REST },
      armR: { 0: REST, 20: { turn: [20, -20, 0] }, 35: { turn: [-10, -20, 0] }, 100: REST },
      armL: { 0: REST, 20: { turn: [-20, -20, 0] }, 35: { turn: [10, -20, 0] }, 100: REST },
      pearl: {
        0: { shift: [0, 0, 0], scale: [1, 1, 1] },
        20: { shift: [-3, 0, 6], scale: [1.4, 1.4, 1.4] },
        35: { shift: [8, 0, 5], scale: [0.7, 0.7, 0.7] },
        100: { shift: [0, 0, 0], scale: [1, 1, 1] },
      },
    } as const;
    const lifted = {
      root: {
        0: { shift: [0, 0, 0] },
        35: { shift: [0, 0, 4] },
        60: { shift: [0, 0, 4] },
        100: { shift: [0, 0, 0] },
      },
      armR: { 0: REST, 30: { turn: [30, -70, 0] }, 60: { turn: [30, -70, 0] }, 100: REST },
      armL: { 0: REST, 30: { turn: [-30, -70, 0] }, 60: { turn: [-30, -70, 0] }, 100: REST },
      pearl: {
        0: { shift: [0, 0, 0], scale: [1, 1, 1] },
        35: { shift: [-9, 0, 26], scale: [1.7, 1.7, 1.7] },
        60: { shift: [-9, 0, 26], scale: [1.7, 1.7, 1.7] },
        100: { shift: [0, 0, 0], scale: [1, 1, 1] },
      },
    } as const;
    const clips = personClips({ strike: sent, shoot: sent, cast: lifted });
    const float = (sway: number, duration?: number) =>
      clip(
        {
          root: { 0: { shift: [0, 0, 0] }, 50: { shift: [0, 0, 2] }, 100: { shift: [0, 0, 0] } },
          body: { 0: { turn: [0, sway, 0] }, 50: { turn: [0, sway + 2, 0] }, 100: { turn: [0, sway, 0] } },
          pearl: { 0: { shift: [0, 0, 0] }, 50: { shift: [0, 0, 3] }, 100: { shift: [0, 0, 0] } },
          armL: { 0: REST, 50: { turn: [-8, -6, 0] }, 100: REST },
          armR: { 0: REST, 50: { turn: [8, -6, 0] }, 100: REST },
        },
        duration,
      );
    return { ...clips, idle: float(0, 3000), move: float(12) };
  })(),
};

export const deepfolkFigures = {
  "unit.deepfolk.tideguard": tideguard,
  "unit.deepfolk.shellguard": shellguard,
  "unit.deepfolk.eel": eel,
  "unit.deepfolk.stormeel": stormeel,
  "unit.deepfolk.singer": singer,
  "unit.deepfolk.tidecaller": tidecaller,
  "unit.deepfolk.jellyfish": jellyfish,
  "unit.deepfolk.drifter": drifter,
  "hero.deepfolk.oracle": oracle,
};
