// Heroes for hire, and tier 3: the figures of tier 2 with what sets the two sides of a fork apart, so that a line stays recognizable.
import type { FigureDef, Paint, PartDef } from "../../../../src/story/figure.ts";
import { BRASS, ball, both, box, INK, IRON, LEATHER, limb, plate, tenths, tube, WOOD } from "./build.ts";
import { deepfolkFigures } from "./deepfolk.ts";
import { leagueFigures } from "./league.ts";
import { face, personBones, personClips, personParts, raise, swing } from "./person.ts";

const STEEL = "#b9bfc8";
const CLOTH = "#f6f0e2";
const FUR = "#8a7a68";
const CORAL = "#e07a5f";
const PEARL = "#f4efe4";
const LIGHTNING = "#ffe066";
const WATER = "#7fc4d6";
const PETAL = "#f0a6c4";

/** `without`: bones whose old parts make room for the new ones. */
const veteran = (
  { parts, ...figure }: FigureDef,
  more: readonly PartDef[],
  without: readonly string[] = [],
): FigureDef => ({
  ...figure,
  parts: [...parts.filter(({ bone: on = "" }) => !without.includes(on)), ...more],
});

const pauldrons = (paint: Paint): PartDef[] =>
  both((side) => ball(side > 0 ? "armR" : "armL", paint, [0, side, 1], [4.4, 4, 3.4], { front: 0.6 }));

/** Places on a circle, for whatever goes around something. */
const around = (count: number, far: number): (readonly [number, number])[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index * 2 * Math.PI) / count;
    return [tenths(Math.cos(angle) * far), tenths(Math.sin(angle) * far)];
  });

const league = {
  // Behind a shield as high as themselves
  "unit.league.wavebreaker": veteran(leagueFigures["unit.league.pikeman"], [
    ...pauldrons(BRASS),
    box("shield", STEEL, [3.4, -1, -1], [1, 7.6, 11], { front: 1 }),
    box("shield", "faction", [4.6, -1, -1], [0.4, 2, 10.6], { front: 1.6 }),
    box("shield", "faction", [4.6, -1, 2], [0.4, 7.2, 2], { front: 1.6 }),
    ball("shield", BRASS, [5.4, -1, 2], 2.2, { front: 2.2 }),
  ]),
  // A cutlass instead of the hook, the rope at the belt
  "unit.league.boarder": veteran(
    leagueFigures["unit.league.dockhand"],
    [
      ...pauldrons(STEEL),
      tube("body", LEATHER, [0, 0, 0], [0, 0, 2.4], 7.6, { front: 0.5 }),
      limb("body", LEATHER, [5.6, 5, 10], [6.6, -5, 1], 1.2, { front: 1.4 }),
      tube("body", CLOTH, [-7, -3, 1], [-7, 3, 1], 4.2),
      limb("tool", LEATHER, [-3, 0, 0], [1.6, 0, 0], 1.3),
      ball("tool", BRASS, [2, 0, 0], [1.4, 3, 3]),
      plate("tool", STEEL, [
        [2, 0, -1.6],
        [12, 0, -1.4],
        [20, 0, 4],
        [13, 0, 3],
        [2, 0, 1.8],
      ]),
    ],
    ["tool"],
  ),
  // An anchor on a chain that goes around the shoulders
  "unit.league.chainthrower": veteran(
    leagueFigures["unit.league.whaler"],
    [
      ...around(9, 8).map(([f, s]) =>
        ball("body", IRON, [f, s, 7 + s * 0.4], [1.7, 1.7, 1.3], { front: 1.2 }),
      ),
      limb("tool", IRON, [0, 0, -10], [0, 0, 18], 1.3),
      limb("tool", IRON, [0, -4, 13], [0, 4, 13], 1.2),
      ...both((side) => limb("tool", IRON, [0, 0, 18], [0, side * 6.5, 14.5], [2, 1.3])),
      ...both((side) =>
        plate("tool", STEEL, [
          [0, side * 5, 15],
          [0, side * 10, 15.5],
          [0, side * 8, 9.5],
        ]),
      ),
    ],
    ["tool"],
  ),
  // A cloak of fur, a feather and a spyglass
  "unit.league.hunter": veteran(leagueFigures["unit.league.whaler"], [
    plate("body", FUR, [
      [-5, -7, 11],
      [-5, 7, 11],
      [-10, 9, -9],
      [-11, 0, -11],
      [-10, -9, -9],
    ]),
    plate(
      "head",
      "faction",
      [
        [0, 6, 11],
        [-5, 9, 20],
        [-11, 9, 24],
        [-6, 7, 13],
      ],
      { front: 2 },
    ),
    tube("shield", BRASS, [-3, 0, 1], [4, 0, 2], [1.4, 1.8], { front: 1 }),
    tube("shield", BRASS, [4, 0, 2], [10, 0, 2.8], [2, 2.6], { front: 1 }),
  ]),
  // Short, wide, and it looks at the sky
  "unit.league.mortar": veteran(
    leagueFigures["unit.league.cannoneer"],
    [
      box("gun", WOOD, [0, 0, -4.4], [8, 5.6, 1.8]),
      box("gun", IRON, [0, 0, -2.4], [3, 5.8, 0.8], { front: 0.3 }),
      ball("gun", IRON, [-1.6, 0, 1], 5.4, { front: 1 }),
      tube("gun", IRON, [-1.6, 0, 1], [4.4, 0, 11], [5.2, 5.8], { front: 1.5 }),
      tube("gun", BRASS, [4.4, 0, 11], [5.6, 0, 13], [6.6, 6.6], { front: 1.6 }),
      tube("gun", INK, [5.6, 0, 13], [5.7, 0, 13.2], 4.6, { front: 1.8, bare: true }),
      ...both((side) => ball("root", IRON, [-3, side * 9, 2.4], 2.6)),
    ],
    ["gun"],
  ),
  // Three barrels side by side
  "unit.league.broadside": veteran(
    leagueFigures["unit.league.cannoneer"],
    [
      box("gun", WOOD, [-1, 0, -2.4], [6, 7.6, 1.6]),
      box("gun", "faction", [5.4, 0, -1.4], [0.6, 8.4, 2.6], { front: 0.8 }),
      ...[-5.4, 0, 5.4].flatMap((side) => [
        tube("gun", IRON, [-6, side, 1.6], [8, side, 3.4], [2.8, 2.3], { front: 1.5 }),
        tube("gun", BRASS, [8, side, 3.4], [10, side, 3.7], 2.8, { front: 1.6 }),
        tube("gun", INK, [10, side, 3.7], [10.2, side, 3.7], 1.7, { front: 1.8, bare: true }),
      ]),
    ],
    ["gun"],
  ),
  // The saw, the mirror on the forehead, a coat that was white once
  "unit.league.surgeon": veteran(
    leagueFigures["unit.league.barber"],
    [
      tube("body", CLOTH, [0, 0, -8], [0, 0, 2], [9, 6.6]),
      tube("head", LEATHER, [0, 0, 8.6], [0, 0, 9.8], 6.3, { front: 0.8 }),
      tube("head", PEARL, [5.6, 0, 10], [6.8, 0, 10.4], 2.9, { front: 3 }),
      limb("shield", WOOD, [-3, 0, 0], [2, 0, 0], 1.6),
      plate("shield", STEEL, [
        [2, 0, -1.6],
        [15, 0, -2.6],
        [15, 0, 1],
        [2, 0, 2.4],
      ]),
    ],
    ["shield"],
  ),
  // Carries the whole store on the back
  "unit.league.quartermaster": veteran(leagueFigures["unit.league.barber"], [
    box("body", WOOD, [-8.6, 0, 5], [3.4, 6.4, 6]),
    box("body", IRON, [-8.6, 0, 5], [3.6, 6.6, 0.8], { front: 0.2 }),
    tube("body", "faction", [-8.6, -6, 13], [-8.6, 6, 13], 2.6),
    limb("body", WOOD, [-9, 5.4, 10], [-9, 5.4, 30], 0.7),
    plate("body", "faction", [
      [-9, 5.4, 30],
      [-19, 5.4, 27],
      [-9, 5.4, 23],
    ]),
    tube("head", "faction", [0, 0, 9.2], [0, 0, 12.6], [6.4, 6.8], { front: 1 }),
    tube("head", INK, [4.6, 0, 9], [9, 0, 8.4], [4, 3], { front: 1.4 }),
  ]),
};

const spine = (name: string, paint: Paint, back: number, heights: readonly number[]): PartDef[] =>
  heights.map((height) => limb(name, paint, [back, 0, height], [back - 7, 0, height + 5], [1.5, 0.3]));

const deepfolk = {
  // The reef has grown over the shell
  "unit.deepfolk.reefwall": veteran(deepfolkFigures["unit.deepfolk.shellguard"], [
    ...[-7, 0, 7].map((side) =>
      limb("body", CORAL, [-6, side, 13], [-9, side * 1.5, side === 0 ? 27 : 23], [2.4, 1]),
    ),
    ...both((side) => limb("body", PETAL, [-8, side * 4, 15], [-13, side * 7, 21], [1.6, 0.7])),
    ball("shield", STEEL, [2.4, 0, -3], [3, 8.4, 9], { front: 0.6 }),
    ball("shield", "faction", [5.2, 0, -5], [1.4, 4, 4], { front: 1.6 }),
  ]),
  // A claw like a hammer
  "unit.deepfolk.breaker": veteran(
    deepfolkFigures["unit.deepfolk.shellguard"],
    [
      ...pauldrons(CORAL),
      limb("tool", CORAL, [0, 0, -2], [0, 0, 8], [2.6, 3.6]),
      ball("tool", CORAL, [0, 0, 13], [5.4, 7, 7.4], { front: 0.6 }),
      limb("tool", CORAL, [0, -4, 17], [1, -3.4, 27], [3.6, 0.9], { front: 0.8 }),
      limb("tool", CORAL, [0, 4, 17], [1, 2.6, 25], [2.8, 0.8], { front: 0.8 }),
      ...both((side) => limb("head", PEARL, [3, side * 4, 9], [7, side * 6.5, 14], [1.4, 0.3], { front: 1 })),
    ],
    ["tool"],
  ),
  // Lightning runs around it from coil to coil
  "unit.deepfolk.stormcoil": veteran(deepfolkFigures["unit.deepfolk.stormeel"], [
    ...around(6, 12).map(([f, s]) => ball("root", LIGHTNING, [f - 1, s, 7], 1.9, { front: 1 })),
    tube("low", LIGHTNING, [0, 0, 4], [0, 0, 5.6], 6.4, { front: 1.2 }),
    tube("middle", LIGHTNING, [0, 0, 4], [0, 0, 5.4], 5.7, { front: 1.2 }),
    ...both((side) => ball("head", LIGHTNING, [-6, side * 6, 14.6], 2.4, { front: 1 })),
  ]),
  // Nothing but teeth and thorns
  "unit.deepfolk.huntingeel": veteran(deepfolkFigures["unit.deepfolk.eel"], [
    ...spine("low", INK, -4, [0, 5]),
    ...spine("middle", INK, -4, [1, 6, 11]),
    ...both((side) => limb("head", INK, [0, side * 4, 6], [-7, side * 7, 9], [1.8, 0.4])),
    ...both((side) =>
      limb("head", PEARL, [6.4, side * 2.2, 2.4], [7.4, side * 2.6, -3], [1.2, 0.2], { front: 2 }),
    ),
    plate("head", CORAL, [
      [3, 0, 8],
      [-2, 0, 15],
      [-8, 0, 13],
      [-4, 0, 6],
    ]),
  ]),
  // Stands in a whirl of its own
  "unit.deepfolk.maelstrom": veteran(deepfolkFigures["unit.deepfolk.tidecaller"], [
    ...around(8, 13).map(([f, s], index, ring) => {
      const [nextF, nextS] = ring[(index + 1) % ring.length] ?? [f, s];
      const paint = index % 2 === 0 ? WATER : "faction";
      return limb("root", paint, [f, s, 2 + index * 0.9], [nextF, nextS, 3 + index * 0.9], [2.2, 1.6]);
    }),
    ...both((side) => ball("body", WATER, [0, side * 6, 11], [3.4, 3.2, 2.4], { front: 1.4 })),
  ]),
  // Lights on threads, as if it were night
  "unit.deepfolk.lullaby": veteran(deepfolkFigures["unit.deepfolk.singer"], [
    tube("head", BRASS, [-1, 0, 10.6], [-1.2, 0, 12.2], 6.2, { front: 1 }),
    ...[-6, 0, 6].flatMap((side) => [
      limb("head", BRASS, [-1, side * 0.8, 12], [2, side * 1.7, 19], 0.6),
      ball("head", "#f7e7a1", [2, side * 1.7, 19.6], 2.3, { front: 1 }),
    ]),
    plate("body", PEARL, [
      [-4.6, -6, 11],
      [-4.6, 6, 11],
      [-11, 9, -7],
      [-11, -9, -7],
    ]),
  ]),
  // A curtain between friend and foe
  "unit.deepfolk.veil": veteran(deepfolkFigures["unit.deepfolk.drifter"], [
    ...around(6, 11).map(([f, s], index, ring) => {
      const [nextF, nextS] = ring[(index + 1) % ring.length] ?? [f, s];
      return plate("bell", index % 2 === 0 ? PEARL : "faction", [
        [f, s, -1],
        [nextF, nextS, -1],
        [nextF, nextS, -11],
        [f, s, -14],
      ]);
    }),
    ...both((side) => ball("bell", PEARL, [0, side * 9, 7], 2, { front: 5 })),
  ]),
  // It looks like a flower, and that is the trick
  "unit.deepfolk.bloom": veteran(deepfolkFigures["unit.deepfolk.jellyfish"], [
    ...around(7, 11).map(([f, s]) =>
      ball("bell", PETAL, [f, s, 6], [f === 0 ? 3.4 : 5, 4.4, 2.2], { front: 5 }),
    ),
    ball("bell", LIGHTNING, [0, 0, 11], [4, 4, 3], { front: 7 }),
    ...around(5, 5).map(([f, s]) =>
      limb("bell", CORAL, [f, s, 9], [f * 1.8, s * 1.8, 17], [1, 0.5], { front: 6 }),
    ),
  ]),
};

const heroes = {
  // A lamp on a pole, a long coat, and a cape against the weather
  "hero.league.lightkeeper": {
    weapon: ["tool"],
    bones: personBones({ right: [30, -30, 0], left: [-14, -20, 0], tool: [38, 30, 0] }),
    parts: [
      ...personParts({
        coat: "#d9a634",
        sleeves: "#d9a634",
        legs: "#3b4a63",
        boots: INK,
        long: 7,
        wide: 0.6,
      }),
      tube("body", "faction", [0, 0, 3], [0, 0, 12.4], [9.4, 4.8], { front: 0.8 }),
      ...face(),
      // Red hair in a plait, below a cap
      ball("head", "#a8452c", [-1.6, 0, 7], [6.6, 7, 6], { front: 0.3 }),
      limb("head", "#a8452c", [-6, 0, 4], [-9, 0, -8], [2.8, 1.4]),
      tube("head", "faction", [0, 0, 10], [0, 0, 13.4], [6.8, 6.2], { front: 1 }),
      tube("head", INK, [3, 0, 11.4], [8.4, 0, 11.4], [4.4, 3], { front: 1.4 }),
      ball("head", BRASS, [6.4, 0, 12], 1.4, { front: 3 }),
      limb("tool", WOOD, [0, 0, -14], [0, 0, 18], 1),
      tube("tool", INK, [0, 0, 18], [0, 0, 20], 4),
      tube("tool", LIGHTNING, [0, 0, 20], [0, 0, 27], 3.4, { front: 0.6 }),
      tube("tool", INK, [0, 0, 27], [0, 0, 31], [4.4, 0.8], { front: 0.8 }),
      tube("shield", BRASS, [-2, 0, 0], [8, 0, 1.4], [1.4, 2.2], { front: 1 }),
    ],
    clips: personClips({ strike: swing, shoot: raise, cast: raise }),
  },
  // Broad, hung with weed, with an anchor stone for a hammer
  "hero.deepfolk.kelpwarden": {
    weapon: ["tool"],
    bones: personBones({ right: [34, -26, 0], left: [-24, 10, 0], tool: [46, 26, 0] }),
    parts: [
      ...personParts({
        coat: "faction",
        sleeves: "#4f7148",
        legs: "#4f7148",
        boots: "#3c5638",
        skin: "#4f7148",
        long: 3,
        wide: 2.4,
      }),
      ...pauldrons("#e3b48c"),
      ball("head", "#4f7148", [0, 0, 6], [6.8, 6.4, 6.4]),
      ...both((side) => ball("head", PEARL, [5, side * 2.8, 7.4], 1.7, { front: 1 })),
      ...both((side) => ball("head", INK, [6.4, side * 3, 7.6], 1, { bare: true, front: 2.5 })),
      // Beard and mane of kelp
      ...[-4, 0, 4].map((side) =>
        limb("head", "#7d9a4e", [4.6, side, 3], [5.4, side * 1.3, side === 0 ? -9 : -6], [2, 0.7], {
          front: 1.5,
        }),
      ),
      ...[-5, 0, 5].map((side) => limb("head", "#7d9a4e", [-4, side, 9], [-9, side * 1.4, -8], [2.8, 1])),
      // Antlers of coral
      ...both((side) =>
        limb("head", CORAL, [0, side * 3.6, 11], [-1, side * 8, 19], [1.6, 0.8], { front: 1 }),
      ),
      ...both((side) =>
        limb("head", CORAL, [-0.4, side * 5.6, 15], [3, side * 5, 20], [1.1, 0.5], { front: 1 }),
      ),
      limb("tool", WOOD, [0, 0, -12], [0, 0, 18], 1.2),
      tube("tool", STEEL, [0, -7, 19], [0, 7, 19], 4.6, { front: 0.6 }),
      tube("tool", "faction", [0, -1.4, 19], [0, 1.4, 19], 5, { front: 0.9 }),
    ],
    clips: personClips({ strike: swing, cast: raise }),
  },
} satisfies Readonly<Record<string, FigureDef>>;

export const veteranFigures = { ...league, ...deepfolk, ...heroes };
