// The figures that victories unlock: skirmishers, specialists, far shooters and colossi. What the kit has no part for,
// such as spears and a cannon, is our own.
import type { Paint, PartDef, Vec } from "../../../src/story/figure.ts";
import type { ModelDef, MoveDefs } from "../../../src/story/model.ts";
import type { Colour } from "../../../src/story/types.ts";
import {
  BASH,
  BLUE,
  BONE,
  body,
  both,
  CROSSBOW,
  cloth,
  DEVIL,
  dead,
  devil,
  dwarf,
  ELF,
  elf,
  GOLD,
  GREEN,
  HAIR,
  human,
  kind,
  ORC,
  orc,
  PINK,
  PURPLE,
  RED,
  STAFF,
  shine,
  skin,
  skull,
  steel,
  THROW,
  TWO_HANDS,
  WINE,
} from "./peoples.ts";

type Limb = Extract<PartDef, { shape: "limb" }>;
const RIGHT = "handslot.r";
const LEFT = "handslot.l";

// In the hand: up is away from the fist
const pole = (bone: string, paint: Paint, low: number, high: number, wide = 0.045): Limb => ({
  ...{ shape: "limb", bone, paint, from: [0, low, 0], to: [0, high, 0], width: [wide, wide] },
});
const spear = (tip: Paint): PartDef[] => [
  pole(RIGHT, "#7a5534", -0.95, 1.35),
  { shape: "limb", bone: RIGHT, paint: tip, from: [0, 1.3, 0], to: [0, 1.85, 0], width: [0.13, 0.01] },
  { shape: "limb", bone: RIGHT, paint: tip, from: [0, 1.36, 0], to: [0, 1.12, 0], width: [0.13, 0.05] },
];
export const hammer = (paint: Paint): PartDef[] => [
  pole(RIGHT, "#6b4a33", -0.35, 0.75),
  { shape: "box", bone: RIGHT, paint, at: [0, 0.82, 0], size: [0.34, 0.18, 0.2] },
  { shape: "box", bone: RIGHT, paint: "#2c2c33", at: [0, 0.82, 0], size: [0.1, 0.21, 0.23] },
];
const rock = (paint: Paint, big: number): PartDef[] => [
  { shape: "ball", bone: RIGHT, paint, at: [0, 0.35, 0], size: [big, big * 0.85, big] },
];
/** Hangs down in three pieces. */
const whip = (paint: Paint): PartDef[] => [
  pole(RIGHT, "#3a2326", -0.15, 0.3, 0.06),
  { shape: "limb", bone: RIGHT, paint, from: [0, 0.28, 0], to: [0.1, 0.85, 0.1], width: [0.05, 0.04] },
  { shape: "limb", bone: RIGHT, paint, from: [0.1, 0.84, 0.1], to: [-0.05, 1.4, 0], width: [0.04, 0.03] },
  { shape: "limb", bone: RIGHT, paint, from: [-0.05, 1.39, 0], to: [0.15, 1.95, -0.1], width: [0.03, 0.01] },
];
const hook = (paint: Paint): PartDef[] => [
  pole(RIGHT, paint, -0.3, 1.0, 0.05),
  { shape: "limb", bone: RIGHT, paint, from: [0, 0.98, 0], to: [0.32, 1.22, 0], width: [0.07, 0.06] },
  { shape: "limb", bone: RIGHT, paint, from: [0.32, 1.22, 0], to: [0.52, 0.9, 0], width: [0.06, 0.01] },
];
/** Points where the crossbows of the kit point to. */
const cannon = (paint: Paint, ring: Paint): PartDef[] => [
  { shape: "tube", bone: RIGHT, paint, from: [-0.55, 0.1, 0], to: [1.05, 0.1, 0], width: [0.24, 0.2] },
  { shape: "tube", bone: RIGHT, paint: ring, from: [0.92, 0.1, 0], to: [1.12, 0.1, 0], width: [0.27, 0.27] },
  { shape: "tube", bone: RIGHT, paint: ring, from: [-0.45, 0.1, 0], to: [-0.3, 0.1, 0], width: [0.28, 0.28] },
  { shape: "ball", bone: RIGHT, paint: "#15151a", at: [1.12, 0.1, 0], size: [0.04, 0.19, 0.19] },
];
const orb = (bone: string, paint: Paint, at: Vec, big: number): PartDef => ({
  ...{ shape: "ball", bone, paint, at, size: [big, big, big] },
});
export const crown = (paint: Paint): PartDef[] => [
  { shape: "tube", bone: "head", paint, from: [0, 0.86, 0], to: [0, 1.0, 0], width: [0.47, 0.5] },
  ...[0, 1, 2, 3, 4, 5].map((at): PartDef => {
    const [x, z] = [Math.sin((at * Math.PI) / 3) * 0.46, Math.cos((at * Math.PI) / 3) * 0.46];
    return {
      ...{ shape: "limb", bone: "head", paint, width: [0.1, 0.01] },
      ...{ from: [x, 0.98, z], to: [x * 1.1, 1.3, z * 1.1] },
    };
  }),
];
/** Out of shoulders and back. */
export const spikes = (paint: Paint, long: number): PartDef[] => [
  ...both({
    ...{ shape: "limb", bone: "chest", paint, width: [0.17, 0.01] },
    ...{ from: [0.42, 0.18, -0.05], to: [0.62 + long * 0.4, 0.45 + long, -0.2] },
  }),
  ...both({
    ...{ shape: "limb", bone: "chest", paint, width: [0.14, 0.01] },
    ...{ from: [0.2, 0.1, -0.3], to: [0.3, 0.35 + long * 0.8, -0.7] },
  }),
];
export const boulders = (paint: Colour): PartDef[] =>
  [-1, 1].flatMap((side): PartDef[] => [
    { shape: "ball", bone: "chest", paint, at: [side * 0.5, 0.2, -0.05], size: [0.24, 0.2, 0.26] },
    { shape: "ball", bone: side > 0 ? LEFT : RIGHT, paint, at: [0, 0, 0], size: [0.21, 0.21, 0.21] },
  ]);

/** Something else in the hand of a higher rank, and still the horns, ears or beard of its people. */
const worn = (people: (def: ModelDef) => ModelDef, extra: readonly PartDef[]): Partial<ModelDef> => ({
  extra: people({ parts: [], extra }).extra ?? [],
});

// A blow that reaches two hexes: nothing flies
const LONG: MoveDefs = {
  shoot: { clip: "1H_Melee_Attack_Stab", hit: 0.4 },
  strike: { clip: "1H_Melee_Attack_Stab", hit: 0.4 },
  cast: { clip: "2H_Melee_Attack_Slice", hit: 0.45 },
};
const LASH: MoveDefs = {
  shoot: { clip: "1H_Melee_Attack_Slice_Diagonal", hit: 0.42 },
  cast: { clip: "1H_Melee_Attack_Chop", hit: 0.4 },
};
const FISTS: MoveDefs = {
  idle: { clip: "Unarmed_Idle" },
  move: { clip: "Walking_A" },
  strike: { clip: "Unarmed_Melee_Attack_Punch_A", hit: 0.4 },
  cast: { clip: "Cheer", hit: 0.4 },
};
const SLOW: MoveDefs = { ...TWO_HANDS, move: { clip: "Walking_A" } };
const BOMB: MoveDefs = { ...THROW, strike: { clip: "Unarmed_Melee_Attack_Punch_A", hit: 0.4 } };
const HUGE = { size: [1.5, 1.42], head: 0.72 } as const;
const STONE: Colour = "#8d8a86";

export const unlocked: Record<string, ModelDef> = Object.fromEntries([
  // Humans
  ...kind(
    "humans.lancer",
    human({
      parts: body("Rogue", "Mage_Head", "Knight_Helmet", "Round_Shield"),
      paint: [...cloth(GREEN, "#d9d4c6"), ["#889398", "faction"]],
      extra: spear("#dfe7ec"),
      moves: LONG,
      reach: true,
    }),
    { parts: body("Knight", "Mage_Head", "Knight_Helmet", "Round_Shield"), paint: cloth(RED, "faction") },
    {
      extra: spear(GOLD),
      parts: body("Knight", "Mage_Head", "Knight_Helmet", "Knight_Cape", "Badge_Shield"),
    },
  ),
  ...kind(
    "humans.grenadier",
    human({
      parts: body("Barbarian", "Mage_Head", "Throwable"),
      paint: [...cloth(BLUE, "faction"), [HAIR.black, "#8a4b26"], ["#675950", "#2c2c33"]],
      extra: [
        orb("hips", "#2c2c33", [0.36, 0.1, 0.1], 0.17),
        orb("hips", "#2c2c33", [-0.36, 0.1, 0.1], 0.17),
      ],
      moves: BOMB,
    }),
    { parts: body("Knight", "Mage_Head", "Throwable"), paint: cloth(RED, "faction") },
    { parts: body("Knight", "Knight_Head", "Knight_Helmet", "Knight_Cape", "Throwable") },
  ),
  ...kind(
    "humans.archmage",
    human({
      parts: body("Mage", "Mage_Head", "Mage_Hat", "1H_Wand", "Spellbook_open"),
      paint: [...cloth(PURPLE, "faction"), ...cloth(PINK, "#f0e6c8"), [HAIR.black, "#e8e4da"]],
      extra: [orb(RIGHT, "#8fd8ff", [0, 0.85, 0], 0.14)],
      moves: STAFF,
      halos: shine("#8fd8ff", [0, 0.85, 0], RIGHT, 1.2),
    }),
    { parts: body("Mage", "Mage_Head", "Mage_Hat", "Mage_Cape", "1H_Wand", "Spellbook_open") },
    { paint: [["#9aa6ac", GOLD]] },
  ),
  ...kind(
    "humans.goliath",
    human({
      ...HUGE,
      parts: body("Knight", "Knight_Head", "Knight_Helmet", "2H_Sword"),
      paint: [...cloth(RED, "faction"), ...steel("#aab6bd"), ["#6b625c", "#59646b"]],
      moves: SLOW,
    }),
    { parts: body("Knight", "Knight_Head", "Knight_Helmet", "Knight_Cape", "2H_Sword") },
    { paint: steel(GOLD) },
  ),

  // Orcs
  ...kind(
    "orcs.hunter",
    orc({
      parts: body("Rogue", "Barbarian_Head"),
      paint: [...cloth(GREEN, "#8a5a34"), ["#889398", "faction"]],
      extra: spear("#e6dcc4"),
      size: [1, 1.06],
      moves: LONG,
      reach: true,
    }),
    { parts: body("Rogue", "Barbarian_Head", "Barbarian_Round_Shield") },
    { parts: body("Rogue", "Barbarian_Head", "Barbarian_Hat", "Barbarian_Round_Shield") },
  ),
  ...kind(
    "orcs.brewer",
    orc({
      parts: body("Barbarian", "Barbarian_Head", "Mug"),
      paint: [...cloth(BLUE, "#d8b27a"), ["#d0d8db", "faction"]],
      // The barrel on the back
      extra: [
        {
          shape: "tube",
          bone: "chest",
          paint: "#8a5a34",
          from: [-0.42, 0, -0.55],
          to: [0.42, 0, -0.55],
          width: [0.34, 0.34],
        },
        {
          shape: "tube",
          bone: "chest",
          paint: "#4d5358",
          from: [-0.28, 0, -0.55],
          to: [-0.18, 0, -0.55],
          width: [0.37, 0.37],
        },
        {
          shape: "tube",
          bone: "chest",
          paint: "#4d5358",
          from: [0.18, 0, -0.55],
          to: [0.28, 0, -0.55],
          width: [0.37, 0.37],
        },
      ],
      size: [1.22, 1],
      moves: { ...STAFF, strike: { clip: "Unarmed_Melee_Attack_Punch_A", hit: 0.4 } },
    }),
    { parts: body("Barbarian", "Barbarian_Head", "Barbarian_Hat", "Mug") },
    { paint: [["#d0d8db", GOLD]] },
  ),
  ...kind(
    "orcs.hurler",
    orc({
      parts: body("Barbarian", "Barbarian_Head"),
      paint: [...cloth(BLUE, "#6b4a33"), ["#d0d8db", "faction"]],
      extra: rock(STONE, 0.36),
      size: [1.25, 1.02],
      moves: BOMB,
    }),
    { ...worn(orc, rock(STONE, 0.42)), parts: body("Barbarian", "Barbarian_Head", "Barbarian_Cape") },
    worn(orc, rock("#a8643c", 0.48)),
  ),
  ...kind(
    "orcs.troll",
    {
      ...HUGE,
      size: [1.6, 1.38],
      parts: body("Barbarian", "Barbarian_Head"),
      paint: [...skin("#5f8f86"), [HAIR.beard, "#22332f"], ...cloth(BLUE, "#5f8f86"), ["#d0d8db", "faction"]],
      extra: [
        // A tree trunk
        {
          shape: "limb",
          bone: RIGHT,
          paint: "#6b4a33",
          from: [0, -0.4, 0],
          to: [0, 1.4, 0],
          width: [0.09, 0.24],
        },
        {
          shape: "limb",
          bone: RIGHT,
          paint: "#6b4a33",
          from: [0, 0.8, 0],
          to: [0.35, 1.15, 0],
          width: [0.08, 0.03],
        },
        ...both({
          ...{ shape: "limb", bone: "head", paint: "#f5ecd2", width: [0.09, 0.015] },
          ...{ from: [0.2, 0.14, 0.46], to: [0.27, 0.56, 0.6] },
        }),
        ...both({
          ...{ shape: "limb", bone: "head", paint: "#5f8f86", width: [0.14, 0.02] },
          ...{ from: [0.44, 0.42, 0.02], to: [0.85, 0.42, -0.15] },
        }),
      ],
      moves: SLOW,
    },
    { parts: body("Barbarian", "Barbarian_Head", "Barbarian_Cape") },
    { paint: [["#727e86", GOLD]] },
  ),

  // Dark elves
  ...kind(
    "darkelves.knifer",
    elf({
      parts: body("Rogue", "Rogue_Head", "Knife", "Knife_Offhand"),
      paint: [...cloth(GREEN, "faction"), ["#889398", "#e8e6f2"]],
      size: [0.86, 0.98],
      moves: THROW,
    }),
    { parts: body("Rogue", "Rogue_Head", "Rogue_Cape", "Knife", "Knife_Offhand") },
    { paint: [["#99a5ab", "#b7ff9a"]] },
  ),
  ...kind(
    "darkelves.weaver",
    elf({
      parts: body("Mage", "Mage_Head", "2H_Staff"),
      paint: [...cloth(PURPLE, "#cfc7ea"), ...cloth(PINK, "faction"), ["#4eae71", "#f3e6ff"]],
      moves: STAFF,
      halos: shine("#d8b0ff"),
    }),
    { parts: body("Mage", "Mage_Head", "Mage_Cape", "2H_Staff") },
    worn(elf, crown("#f3e6ff")),
  ),
  ...kind(
    "darkelves.nighthunter",
    elf({
      parts: body("Rogue", "Rogue_Head", "Skeleton_Rogue_Hood", "Rogue_Cape", "2H_Crossbow"),
      paint: [...cloth(GREEN, "#1f1b2e"), ...cloth(WINE, "faction"), ["#889398", "#5a4f86"]],
      size: [0.88, 1.12],
      moves: CROSSBOW,
    }),
    { paint: [["#009156", "faction"]] },
    { paint: cloth(GREEN, "faction") },
  ),
  ...kind(
    "darkelves.obsidian",
    {
      ...HUGE,
      size: [1.34, 1.42],
      parts: body("Knight", "Knight_Head", "Knight_Helmet"),
      paint: [
        ...skin(ELF),
        ...steel("#2a2440"),
        ...cloth(RED, "faction"),
        ["#6b625c", "#1c182b"],
        ["#7f898e", "#3a3258"],
      ],
      extra: [...spikes("faction", 0.5), ...boulders("#2a2440")],
      moves: FISTS,
    },
    { extra: [...spikes("faction", 0.75), ...boulders("#2a2440")] },
    { extra: [...spikes("#f3e6ff", 0.95), ...boulders("#3a3258")] },
  ),

  // Demons
  ...kind(
    "demons.lasher",
    devil(0.3)({
      parts: body("Rogue", "Rogue_Head"),
      paint: [...cloth(GREEN, "#2b1a1c"), ["#889398", "faction"]],
      extra: whip("#ffb04a"),
      size: [0.92, 1.02],
      moves: LASH,
      reach: true,
    }),
    { parts: body("Rogue", "Rogue_Head", "Rogue_Cape") },
    { paint: [["#009156", "faction"]] },
  ),
  ...kind(
    "demons.bloodpriest",
    devil(0.6)({
      parts: body("Mage", "Mage_Head", "Skeleton_Staff", "Spellbook"),
      paint: [...cloth(PURPLE, "#7a1420"), ...cloth(PINK, "#f0dcc0"), ["#9aa6ac", "faction"]],
      moves: STAFF,
      halos: shine("#ff4a4a"),
    }),
    { parts: body("Mage", "Mage_Head", "Mage_Cape", "Skeleton_Staff", "Spellbook") },
    { paint: [["#9aa6ac", GOLD]] },
  ),
  ...kind(
    "demons.warlock",
    devil(0.4)({
      parts: body("Mage", "Rogue_Head_Hooded", "2H_Staff"),
      paint: [
        ...cloth(PURPLE, "#1d1214"),
        ...cloth(PINK, "faction"),
        ...cloth(GREEN, "#1d1214"),
        ["#4eae71", "#ffb04a"],
      ],
      extra: [orb(LEFT, "#ff8a3a", [0, 0.25, 0], 0.18)],
      moves: STAFF,
      halos: shine("#ff8a3a", [0, 0.25, 0], LEFT, 1.2),
    }),
    { parts: body("Mage", "Rogue_Head_Hooded", "Mage_Cape", "2H_Staff") },
    worn(devil(0.4), [orb(LEFT, "#ffd27a", [0, 0.3, 0], 0.24)]),
  ),
  ...kind(
    "demons.behemoth",
    devil(1)({
      ...HUGE,
      parts: body("Barbarian", "Barbarian_Head"),
      paint: [...cloth(BLUE, "#8f2a20"), ...skin("#8f2a20"), ["#d0d8db", "#3a1518"], ["#6d5e55", "faction"]],
      extra: [...spikes("#efe0c0", 0.35), ...boulders("#5c1a16")],
      moves: { ...FISTS, shoot: { clip: "Cheer", hit: 0.4 } },
    }),
    worn(devil(1.1), [...spikes("#ffb04a", 0.55), ...boulders("#5c1a16")]),
    worn(devil(1.2), [...spikes("#ffd27a", 0.8), ...boulders("#ff8a3a")]),
  ),

  // Dwarves
  ...kind(
    "dwarves.hammerer",
    dwarf("#d9a441")({
      parts: body("Barbarian", "Barbarian_Head"),
      paint: [...cloth(BLUE, "faction"), ["#d0d8db", "#6b4a33"]],
      extra: hammer("#98a4aa"),
      moves: THROW,
    }),
    { parts: body("Knight", "Barbarian_Head"), paint: cloth(RED, "faction") },
    { parts: body("Knight", "Barbarian_Head", "Skeleton_Warrior_Helmet", "Knight_Cape") },
  ),
  ...kind(
    "dwarves.hookman",
    dwarf("#3d3531")({
      parts: body("Knight", "Barbarian_Head", "Barbarian_Round_Shield"),
      paint: [...cloth(RED, "#4b5c74"), ["#6b625c", "faction"]],
      extra: hook("#c8ced2"),
      moves: BASH,
    }),
    { parts: body("Knight", "Barbarian_Head", "Skeleton_Warrior_Helmet", "Barbarian_Round_Shield") },
    { paint: steel(GOLD) },
  ),
  ...kind(
    "dwarves.cannoneer",
    dwarf("#a8402a")({
      parts: body("Rogue", "Barbarian_Head", "Knight_Helmet"),
      paint: [...cloth(GREEN, "#5a4636"), ["#889398", "faction"]],
      extra: cannon("#4d5358", "faction"),
      size: [1.2, 0.84],
      moves: CROSSBOW,
    }),
    { parts: body("Knight", "Barbarian_Head", "Knight_Helmet"), paint: cloth(RED, "faction") },
    worn(dwarf("#a8402a"), cannon("#4d5358", GOLD)),
  ),
  ...kind(
    "dwarves.golem",
    {
      ...HUGE,
      size: [1.62, 1.26],
      parts: body("Knight", "Knight_Head", "Knight_Helmet"),
      paint: [
        ...skin(STONE),
        ...steel(STONE),
        ...cloth(RED, "faction"),
        ["#6b625c", "#6f6c69"],
        ["#7f898e", "#a5a29d"],
      ],
      extra: boulders("#77746f"),
      moves: FISTS,
    },
    {
      extra: [...boulders("#77746f"), orb("chest", "#6fd6ff", [0, 0, 0.4], 0.16)],
      halos: shine("#6fd6ff", [0, 0, 0.5], "chest"),
    },
    { extra: [...boulders(GOLD), orb("chest", "#6fd6ff", [0, 0, 0.4], 0.2)] },
  ),

  // The dead
  ...kind(
    "necromancers.wraith",
    dead({
      parts: body("Skeleton_Mage", ...skull("Skeleton_Rogue"), "Skeleton_Rogue_Hood", "Skeleton_Rogue_Cape"),
      paint: [...cloth(WINE, "#bfe9e2"), ...cloth(BONE, "#eafffb"), ["#837c76", "faction"]],
      size: [0.9, 1.08],
      moves: { ...STAFF, shoot: { clip: "1H_Melee_Attack_Stab", hit: 0.4 } },
      reach: true,
    }),
    { paint: [["#7b243e", "faction"]] },
    { paint: cloth(WINE, "faction") },
  ),
  ...kind(
    "necromancers.plague",
    dead({
      parts: body("Skeleton_Minion", ...skull("Skeleton_Minion"), "Skeleton_Rogue_Hood", "Throwable"),
      paint: [
        ...cloth(BONE, "#b8c98a"),
        ...cloth(WINE, "#4f5a2e"),
        ["#af6d51", "faction"],
        ["#675950", "#8fd14a"],
      ],
      extra: [orb("hips", "#8fd14a", [0.34, 0.1, 0.12], 0.17)],
      size: [1.08, 0.98],
      moves: BOMB,
    }),
    {
      parts: body(
        "Skeleton_Minion",
        ...skull("Skeleton_Minion"),
        ...["Skeleton_Rogue_Hood", "Skeleton_Minion_Cloak", "Throwable"],
      ),
    },
    { paint: cloth(WINE, "faction") },
  ),
  ...kind(
    "necromancers.lich",
    dead({
      parts: body("Skeleton_Mage", ...skull("Skeleton_Mage", "Skull"), "2H_Staff"),
      paint: [...cloth(WINE, "#3b2f57"), ["#837c76", GOLD], ["#4eae71", "#7dffe6"]],
      extra: crown(GOLD),
      size: [1, 1.12],
      moves: STAFF,
      halos: shine("#7dffe6"),
    }),
    {
      parts: body("Skeleton_Mage", ...skull("Skeleton_Mage", "Skull"), "Mage_Cape", "2H_Staff"),
      paint: cloth(PINK, "#3b2f57"),
    },
    { paint: cloth(WINE, "faction") },
  ),
  ...kind(
    "necromancers.bonegiant",
    dead({
      ...HUGE,
      size: [1.5, 1.46],
      parts: body("Skeleton_Warrior", ...skull("Skeleton_Warrior"), "2H_Axe"),
      paint: [...cloth(WINE, "faction"), ["#727e86", "#aab4c4"], ["#67605a", "#4a4643"]],
      extra: spikes("#e6dcc4", 0.3),
      moves: SLOW,
    }),
    { parts: body("Skeleton_Warrior", ...skull("Skeleton_Warrior"), "Skeleton_Warrior_Helmet", "2H_Axe") },
    { extra: spikes("#7dffe6", 0.6) },
  ),
]);
