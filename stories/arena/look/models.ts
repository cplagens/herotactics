// How everybody looks: put together from the parts of look/kit.bin (docs/ASSETS.md), painted anew, with some additions of
// our own. Higher ranks are bigger and carry more.
import type { PartDef, Vec } from "../../../src/story/figure.ts";
import type { ModelDef, ModelsLook, MoveDefs } from "../../../src/story/model.ts";
import type { Colour } from "../../../src/story/types.ts";
import { rankId } from "../factions/ranks.ts";

type Paints = NonNullable<ModelDef["paint"]>;

const body = (name: string, ...more: readonly string[]) => [
  ...["ArmLeft", "ArmRight", "Body", "LegLeft", "LegRight"].map((part) => `${name}_${part}`),
  ...more,
];
const skull = (name: string, head = "Head") => [head, "Jaw", "Eyes"].map((part) => `${name}_${part}`);

// Colours of the kit
const SKIN: readonly Colour[] = ["#ebbc93", "#f5bd98", "#f5ba94", "#f4b690", "#f3b189", "#d9ad7b"];
const skin = (to: Colour): Paints => SKIN.map((from) => [from, to] as const);
const STEEL: readonly Colour[] = ["#737c81", "#98a4aa"];
const steel = (to: Colour): Paints => STEEL.map((from) => [from, to] as const);
const RED: readonly Colour[] = ["#e95659", "#cc252c", "#921e38", "#d52c31", "#b12030"];
const GREEN: readonly Colour[] = ["#009156", "#06785c", "#028858", "#09574d", "#008554"];
const PURPLE: readonly Colour[] = ["#4c4876", "#5c5888", "#302d51"];
const PINK: readonly Colour[] = ["#ac1a5d", "#8c1b52"];
const WINE: readonly Colour[] = ["#7b243e", "#5c2239", "#80253f", "#4b2036", "#6d233c", "#8c2541"];
const BLUE: readonly Colour[] = ["#506e84", "#4a667a"];
const cloth = (from: readonly Colour[], to: Colour | "faction"): Paints =>
  from.map((one) => [one, to] as const);
const BONE: readonly Colour[] = ["#dfbb98", "#d4a77b", "#ecd7c2"];
const HAIR = { beard: "#928a82", brown: "#a05f47", black: "#222224" } as const;

// Movements by what somebody holds
const ONE_HAND: MoveDefs = { strike: { clip: "1H_Melee_Attack_Slice_Diagonal", hit: 0.42 } };
const STAB: MoveDefs = { strike: { clip: "1H_Melee_Attack_Stab", hit: 0.4 } };
const TWO_HANDS: MoveDefs = {
  idle: { clip: "2H_Melee_Idle" },
  strike: { clip: "2H_Melee_Attack_Chop", hit: 0.5 },
  cast: { clip: "2H_Melee_Attack_Spin", hit: 0.45 },
};
const TWO_WEAPONS: MoveDefs = { strike: { clip: "Dualwield_Melee_Attack_Slice", hit: 0.42 } };
const BASH: MoveDefs = { ...ONE_HAND, cast: { clip: "Block_Attack", hit: 0.4 } };
const CROSSBOW: MoveDefs = {
  shoot: { clip: "2H_Ranged_Shoot", hit: 0.3 },
  cast: { clip: "2H_Ranged_Shoot", hit: 0.3 },
  strike: { clip: "Unarmed_Melee_Attack_Punch_A", hit: 0.4 },
};
const THROW: MoveDefs = {
  shoot: { clip: "Throw", hit: 0.45 },
  cast: { clip: "Throw", hit: 0.45 },
  ...ONE_HAND,
};
const STAFF: MoveDefs = {
  shoot: { clip: "Spellcast_Shoot", hit: 0.4 },
  cast: { clip: "Spellcast_Raise", hit: 0.5 },
  strike: { clip: "1H_Melee_Attack_Chop", hit: 0.4 },
};

// Our own additions, seen from the joint of the head: [left, up, forward]
const mirrored = ([x, y, z]: Vec): Vec => [-x, y, z];
function both(part: Extract<PartDef, { shape: "limb" }>): PartDef[] {
  return [part, { ...part, from: mirrored(part.from), to: mirrored(part.to) }];
}
const horns = (paint: Colour, long: number): PartDef[] => [
  ...both({
    ...{ shape: "limb", bone: "head", paint, width: [0.13, 0.1] },
    ...{ from: [0.34, 0.78, 0.1], to: [0.62, 0.95, 0.12] },
  }),
  ...both({
    ...{ shape: "limb", bone: "head", paint, width: [0.1, 0.015] },
    ...{ from: [0.61, 0.94, 0.12], to: [0.7, 0.95 + long, 0.22] },
  }),
];
const tusks = both({
  ...{ shape: "limb", bone: "head", paint: "#f5ecd2", width: [0.065, 0.012] },
  ...{ from: [0.17, 0.16, 0.47], to: [0.21, 0.4, 0.56] },
});
const ears = (paint: Colour, long: number): PartDef[] =>
  both({
    ...{ shape: "limb", bone: "head", paint, width: [0.12, 0.012] },
    ...{ from: [0.44, 0.42, 0.02], to: [0.5 + long, 0.62 + long * 0.35, -0.16] },
  });
const beard = (paint: Colour): PartDef[] => [
  { shape: "ball", bone: "head", paint, at: [0, 0.1, 0.36], size: [0.33, 0.25, 0.2] },
  { shape: "limb", bone: "head", paint, from: [0, 0.02, 0.44], to: [0, -0.44, 0.52], width: [0.24, 0.05] },
];
/** The heads of the kit without a hat are bald from behind. */
const hair = (paint: Colour): PartDef => ({
  ...{ shape: "ball", bone: "head", paint, at: [0, 0.56, -0.12], size: [0.52, 0.44, 0.46] },
});
const tail = (paint: Colour): PartDef[] => [
  { shape: "limb", bone: "hips", paint, from: [0, 0.05, -0.25], to: [0, -0.1, -0.75], width: [0.09, 0.06] },
  { shape: "limb", bone: "hips", paint, from: [0, -0.1, -0.74], to: [0, 0.3, -1.05], width: [0.06, 0.02] },
];

// Peoples: what all of one faction have in common
const human = (def: ModelDef): ModelDef => def;
const ORC = "#79a445";
const orc = ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
  size: [1.1, 1.03],
  ...def,
  paint: [...skin(ORC), [HAIR.beard, "#3a2f2a"], ...paint],
  extra: [...tusks, ...ears(ORC, 0.12), ...extra],
});
const ELF = "#8d83b8";
const elf = ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
  size: [0.9, 1.05],
  head: 0.92,
  ...def,
  paint: [...skin(ELF), [HAIR.brown, "#e8e6f2"], ["#81412f", "#c9c4de"], [HAIR.black, "#efedf7"], ...paint],
  extra: [...ears(ELF, 0.34), ...extra],
});
const DEVIL = "#c8402f";
const devil =
  (long: number) =>
  ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
    ...def,
    paint: [
      ...skin(DEVIL),
      [HAIR.beard, "#2b1a1c"],
      [HAIR.brown, "#2b1a1c"],
      [HAIR.black, "#1d1214"],
      ...paint,
    ],
    extra: [...horns("#efe0c0", long), ...tail(DEVIL), ...extra],
  });
const dwarf =
  (mane: Colour) =>
  ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
    size: [1.12, 0.8],
    head: 1.06,
    ...def,
    paint: [[HAIR.beard, mane], ["#736762", mane], [HAIR.brown, mane], [HAIR.black, mane], ...paint],
    extra: [...beard(mane), hair(mane), ...extra],
  });
const dead = (def: ModelDef): ModelDef => ({
  size: [0.98, 1],
  ...def,
  paint: [...cloth(BONE, "#e6dcc4"), ...(def.paint ?? [])],
});

/** The three ranks of a kind. `more`: what comes on top of the rank before. */
function kind(id: string, def: ModelDef, ...more: readonly Partial<ModelDef>[]): [string, ModelDef][] {
  let now = def;
  return [1, 2, 3].map((rank) => {
    const extra = more[rank - 2];
    if (extra) now = { ...now, ...extra, paint: [...(extra.paint ?? []), ...(now.paint ?? [])] };
    const grown = 1 + 0.07 * (rank - 1);
    const [wide, high] = now.size ?? [1, 1];
    return [`unit.${rankId(id, rank)}`, { ...now, size: [wide * grown, high * grown] }];
  });
}
const GOLD: Colour = "#e0b04a";

const figures: Record<string, ModelDef> = Object.fromEntries([
  // Humans: steel and blue
  ...kind(
    "humans.swordsman",
    human({
      parts: body("Knight", "Mage_Head", "1H_Sword", "Round_Shield"),
      paint: [...cloth(RED, "faction"), [HAIR.black, "#6b3f24"]],
      moves: ONE_HAND,
    }),
    { parts: body("Knight", "Knight_Head", "Knight_Helmet", "1H_Sword", "Badge_Shield") },
    { parts: body("Knight", "Knight_Head", "Knight_Helmet", "Knight_Cape", "1H_Sword", "Badge_Shield") },
  ),
  ...kind(
    "humans.crossbow",
    human({
      parts: body("Rogue", "Rogue_Head", "2H_Crossbow"),
      paint: cloth(GREEN, "faction"),
      moves: CROSSBOW,
    }),
    { parts: body("Rogue", "Rogue_Head_Hooded", "2H_Crossbow") },
    { parts: body("Rogue", "Rogue_Head_Hooded", "Rogue_Cape", "2H_Crossbow") },
  ),
  ...kind(
    "humans.guard",
    human({
      parts: body("Knight", "Knight_Head", "Knight_Helmet", "1H_Sword", "Rectangle_Shield"),
      paint: [...cloth(RED, "faction"), ["#6b625c", "faction"]],
      size: [1.12, 1.04],
      moves: BASH,
    }),
    { parts: body("Knight", "Knight_Head", "Knight_Helmet", "Knight_Cape", "1H_Sword", "Spike_Shield") },
    { paint: [["#7f898e", GOLD]] },
  ),
  ...kind(
    "humans.priest",
    human({
      parts: body("Mage", "Mage_Head", "2H_Staff"),
      paint: [
        ...cloth(PURPLE, "#e9e4d6"),
        ...cloth(PINK, "faction"),
        [HAIR.black, "#c9a25e"],
        ["#4eae71", "#ffe28a"],
      ],
      moves: STAFF,
    }),
    { parts: body("Mage", "Mage_Head", "Mage_Cape", "2H_Staff", "Spellbook_open") },
    { paint: [["#9aa6ac", GOLD]] },
  ),
  ...kind(
    "humans.champion",
    human({
      parts: body("Knight", "Knight_Head", "Knight_Helmet", "Knight_Cape", "2H_Sword"),
      paint: cloth(RED, "faction"),
      size: [1.1, 1.1],
      moves: TWO_HANDS,
    }),
    { paint: [["#98a4aa", GOLD]] },
    {
      paint: [
        ["#7f898e", GOLD],
        ["#a5b2b8", "#fff0c0"],
      ],
    },
  ),

  // Orcs: green, broad, furs
  ...kind(
    "orcs.brawler",
    orc({
      parts: body("Barbarian", "Barbarian_Head", "1H_Axe"),
      paint: cloth(BLUE, "faction"),
      moves: ONE_HAND,
    }),
    { parts: body("Barbarian", "Barbarian_Head", "1H_Axe", "Barbarian_Round_Shield") },
    { parts: body("Barbarian", "Barbarian_Head", "Barbarian_Hat", "1H_Axe", "Barbarian_Round_Shield") },
  ),
  ...kind(
    "orcs.thrower",
    orc({
      parts: body("Rogue", "Barbarian_Head", "1H_Axe"),
      paint: [...cloth(GREEN, "#7b5a3a"), ["#889398", "faction"]],
      moves: THROW,
    }),
    { parts: body("Rogue", "Barbarian_Head", "1H_Axe", "1H_Axe_Offhand") },
    { parts: body("Rogue", "Barbarian_Head", "Barbarian_Cape", "1H_Axe", "1H_Axe_Offhand") },
  ),
  ...kind(
    "orcs.basher",
    orc({
      parts: body("Barbarian", "Barbarian_Head", "Skeleton_Shield_Large_A", "Skeleton_Axe"),
      paint: cloth(BLUE, "faction"),
      size: [1.3, 1.1],
      moves: BASH,
    }),
    {
      parts: body("Barbarian", "Barbarian_Head", "Barbarian_Cape", "Skeleton_Shield_Large_A", "Skeleton_Axe"),
    },
    { parts: body("Knight", "Barbarian_Head", "Barbarian_Cape", "Skeleton_Shield_Large_A", "Skeleton_Axe") },
  ),
  ...kind(
    "orcs.shaman",
    orc({
      parts: body("Mage", "Barbarian_Head", "Barbarian_Hat", "Skeleton_Staff"),
      paint: [...cloth(PURPLE, "#6b4a33"), ...cloth(PINK, "faction")],
      moves: STAFF,
    }),
    { parts: body("Mage", "Barbarian_Head", "Barbarian_Hat", "Mage_Cape", "Skeleton_Staff") },
    { paint: [["#9aa6ac", GOLD]] },
  ),
  ...kind(
    "orcs.berserker",
    orc({
      parts: body("Barbarian", "Barbarian_Head", "2H_Axe"),
      paint: [...cloth(BLUE, ORC), ["#d0d8db", "faction"]],
      size: [1.24, 1.16],
      moves: TWO_HANDS,
    }),
    { parts: body("Barbarian", "Barbarian_Head", "Barbarian_Cape", "2H_Axe") },
    { parts: body("Barbarian", "Barbarian_Head", "Barbarian_Hat", "Barbarian_Cape", "2H_Axe") },
  ),

  // Dark elves: slender, violet skin, white hair
  ...kind(
    "darkelves.blade",
    elf({
      parts: body("Rogue", "Rogue_Head", "1H_Sword"),
      paint: [...cloth(GREEN, "#3a3350"), ["#889398", "faction"]],
      moves: STAB,
    }),
    { parts: body("Rogue", "Rogue_Head", "1H_Sword", "1H_Sword_Offhand"), moves: TWO_WEAPONS },
    {
      parts: body("Rogue", "Rogue_Head", "Rogue_Cape", "1H_Sword", "1H_Sword_Offhand"),
      paint: [["#009156", "faction"]],
    },
  ),
  ...kind(
    "darkelves.archer",
    elf({
      parts: body("Rogue", "Rogue_Head_Hooded", "2H_Crossbow"),
      paint: [...cloth(GREEN, "#4a3f6b"), [HAIR.brown, "faction"]],
      extra: [],
      moves: CROSSBOW,
    }),
    { parts: body("Rogue", "Rogue_Head_Hooded", "Rogue_Cape", "2H_Crossbow") },
    { paint: cloth(GREEN, "faction") },
  ),
  ...kind(
    "darkelves.warden",
    elf({
      parts: body("Knight", "Rogue_Head", "Skeleton_Blade", "Spike_Shield"),
      paint: [...steel("#554f73"), ...cloth(RED, "faction")],
      size: [1, 1.08],
      moves: BASH,
    }),
    { parts: body("Knight", "Rogue_Head", "Knight_Cape", "Skeleton_Blade", "Spike_Shield") },
    { paint: [["#98a4aa", "faction"]] },
  ),
  ...kind(
    "darkelves.witch",
    elf({
      parts: body("Mage", "Mage_Head", "1H_Wand", "Spellbook_open"),
      paint: [...cloth(PURPLE, "#3b2f57"), ["#9aa6ac", "faction"], ["#838d93", "faction"]],
      moves: STAFF,
    }),
    { parts: body("Mage", "Mage_Head", "Mage_Cape", "1H_Wand", "Spellbook_open") },
    {
      parts: body("Mage", "Mage_Head", "Mage_Cape", "Skeleton_Mage_Hat", "1H_Wand", "Spellbook_open"),
      paint: cloth(WINE, "#3b2f57"),
    },
  ),
  ...kind(
    "darkelves.assassin",
    elf({
      parts: body("Rogue", "Rogue_Head_Hooded", "Rogue_Cape", "Knife", "Knife_Offhand"),
      paint: [...cloth(GREEN, "#241f33"), [HAIR.brown, "faction"], ["#889398", "faction"]],
      size: [0.95, 1.1],
      moves: TWO_WEAPONS,
    }),
    { paint: [["#697175", "faction"]] },
    { paint: [["#99a5ab", "#f3e6ff"]] },
  ),

  // Demons: red, horned, with a tail
  ...kind(
    "demons.imp",
    devil(0.2)({
      parts: body("Barbarian", "Rogue_Head", "Skeleton_Blade"),
      paint: [...cloth(BLUE, DEVIL), ["#d0d8db", "#3a2326"], ["#63554d", "#3a2326"]],
      size: [0.92, 0.88],
      moves: ONE_HAND,
    }),
    { parts: body("Barbarian", "Rogue_Head", "Skeleton_Blade", "Skeleton_Shield_Small_A") },
    { size: [1, 0.95] },
  ),
  ...kind(
    "demons.spitter",
    devil(0.3)({
      parts: body("Mage", "Rogue_Head", "Throwable"),
      paint: [...cloth(PURPLE, "#4a1d22"), ["#9aa6ac", "faction"], ["#675950", "#ff8a3a"]],
      moves: { ...STAFF, cast: { clip: "Throw", hit: 0.45 }, shoot: { clip: "Throw", hit: 0.45 } },
    }),
    { parts: body("Mage", "Rogue_Head", "Mage_Cape", "Throwable"), paint: cloth(PINK, "faction") },
    { paint: [["#4c4876", "#7a2222"]] },
  ),
  ...kind(
    "demons.horned",
    devil(0.55)({
      parts: body("Knight", "Barbarian_Head", "Skeleton_Axe", "Skeleton_Shield_Large_A"),
      paint: [...steel("#5a4347"), ...cloth(RED, "faction")],
      size: [1.22, 1.08],
      moves: BASH,
    }),
    { parts: body("Knight", "Barbarian_Head", "Knight_Cape", "Skeleton_Axe", "Skeleton_Shield_Large_A") },
    { paint: [["#98a4aa", "#ffb04a"]] },
  ),
  ...kind(
    "demons.tormentor",
    devil(0.45)({
      parts: body("Skeleton_Mage", "Mage_Head", "Skeleton_Staff"),
      paint: [...cloth(WINE, "faction"), ...cloth(BONE, DEVIL), ["#837c76", "#3a2326"]],
      size: [0.96, 1.08],
      moves: STAFF,
    }),
    {
      parts: body("Skeleton_Mage", "Mage_Head", "Mage_Cape", "Skeleton_Staff"),
      paint: cloth(PINK, "#3a1518"),
    },
    { paint: [["#837c76", "#ffb04a"]] },
  ),
  ...kind(
    "demons.fiend",
    devil(0.75)({
      parts: body("Barbarian", "Barbarian_Head", "2H_Axe"),
      paint: [...cloth(BLUE, DEVIL), ["#d0d8db", "faction"], ["#727e86", "#5a4347"]],
      size: [1.28, 1.22],
      moves: TWO_HANDS,
    }),
    {
      parts: body("Barbarian", "Barbarian_Head", "Barbarian_Cape", "2H_Axe"),
      paint: [["#6d5e55", "#3a1518"]],
    },
    { paint: [["#727e86", "#ffb04a"]] },
  ),

  // Dwarves: short, broad, bearded
  ...kind(
    "dwarves.axeman",
    dwarf("#c8742f")({
      parts: body("Knight", "Barbarian_Head", "1H_Axe", "Round_Shield"),
      paint: [...cloth(RED, "faction"), ["#6b625c", "faction"], ["#6c5e55", "faction"]],
      moves: ONE_HAND,
    }),
    { parts: body("Knight", "Barbarian_Head", "Skeleton_Warrior_Helmet", "1H_Axe", "Round_Shield") },
    {
      parts: body(
        "Knight",
        "Barbarian_Head",
        "Skeleton_Warrior_Helmet",
        "Knight_Cape",
        "1H_Axe",
        "Badge_Shield",
      ),
    },
  ),
  ...kind(
    "dwarves.marksman",
    dwarf("#6b4a33")({
      parts: body("Rogue", "Barbarian_Head", "2H_Crossbow"),
      paint: [...cloth(GREEN, "faction")],
      moves: CROSSBOW,
    }),
    { parts: body("Rogue", "Barbarian_Head", "Rogue_Cape", "2H_Crossbow") },
    { parts: body("Knight", "Barbarian_Head", "Rogue_Cape", "2H_Crossbow") },
  ),
  ...kind(
    "dwarves.shieldbearer",
    dwarf("#8f8b86")({
      parts: body("Knight", "Barbarian_Head", "Skeleton_Warrior_Helmet", "1H_Axe", "Rectangle_Shield"),
      paint: [...cloth(RED, "faction"), ["#6c5d54", "faction"]],
      size: [1.28, 0.86],
      moves: BASH,
    }),
    {
      parts: body(
        "Knight",
        "Barbarian_Head",
        "Skeleton_Warrior_Helmet",
        "Knight_Cape",
        "1H_Axe",
        "Rectangle_Shield",
      ),
    },
    { paint: [["#98a4aa", GOLD]] },
  ),
  ...kind(
    "dwarves.runesmith",
    dwarf("#eee8dc")({
      parts: body("Mage", "Barbarian_Head", "2H_Staff"),
      paint: [
        ...cloth(PURPLE, "#4b5c74"),
        ...cloth(PINK, "faction"),
        ["#4eae71", "#6fd6ff"],
        ["#9aa6ac", "faction"],
      ],
      moves: STAFF,
    }),
    { parts: body("Mage", "Barbarian_Head", "Mage_Cape", "2H_Staff") },
    { paint: [["#737c81", GOLD]] },
  ),
  ...kind(
    "dwarves.bombardier",
    dwarf("#2f2a2a")({
      parts: body("Barbarian", "Barbarian_Head", "Throwable", "Mug"),
      paint: [...cloth(BLUE, "faction"), ["#675950", "#2c2c33"]],
      size: [1.2, 0.84],
      moves: { ...THROW, strike: { clip: "Unarmed_Melee_Attack_Punch_A", hit: 0.4 } },
    }),
    { parts: body("Barbarian", "Barbarian_Head", "Barbarian_Cape", "Throwable", "Mug") },
    { parts: body("Knight", "Barbarian_Head", "Barbarian_Cape", "Throwable", "Mug") },
  ),

  // The dead: bones, dark cloth, glowing eyes
  ...kind(
    "necromancers.skeleton",
    dead({
      parts: body("Skeleton_Minion", ...skull("Skeleton_Minion"), "Skeleton_Minion_Cloak", "Skeleton_Blade"),
      paint: [["#af6d51", "faction"]],
      moves: ONE_HAND,
    }),
    {
      parts: body(
        "Skeleton_Minion",
        ...skull("Skeleton_Minion"),
        "Skeleton_Minion_Cloak",
        "Skeleton_Blade",
        "Skeleton_Shield_Small_A",
      ),
    },
    {
      parts: body(
        "Skeleton_Warrior",
        ...skull("Skeleton_Warrior"),
        "Skeleton_Warrior_Cloak",
        "Skeleton_Blade",
        "Skeleton_Shield_Small_A",
      ),
      paint: cloth(WINE, "faction"),
    },
  ),
  ...kind(
    "necromancers.archer",
    dead({
      parts: body("Skeleton_Rogue", ...skull("Skeleton_Rogue"), "Skeleton_Crossbow"),
      paint: cloth(WINE, "faction"),
      moves: { ...CROSSBOW, shoot: { clip: "1H_Ranged_Shoot", hit: 0.3 } },
    }),
    { parts: body("Skeleton_Rogue", ...skull("Skeleton_Rogue"), "Skeleton_Rogue_Hood", "Skeleton_Crossbow") },
    {
      parts: body(
        "Skeleton_Rogue",
        ...skull("Skeleton_Rogue"),
        "Skeleton_Rogue_Hood",
        "Skeleton_Rogue_Cape",
        "Skeleton_Crossbow",
      ),
    },
  ),
  ...kind(
    "necromancers.boneguard",
    dead({
      parts: body(
        "Skeleton_Warrior",
        ...skull("Skeleton_Warrior"),
        "Skeleton_Axe",
        "Skeleton_Shield_Large_A",
      ),
      paint: [...cloth(WINE, "faction"), ["#67605a", "faction"]],
      size: [1.15, 1.05],
      moves: BASH,
    }),
    {
      parts: body(
        "Skeleton_Warrior",
        ...skull("Skeleton_Warrior"),
        "Skeleton_Warrior_Helmet",
        "Skeleton_Axe",
        "Skeleton_Shield_Large_A",
      ),
    },
    {
      parts: body(
        "Skeleton_Warrior",
        ...skull("Skeleton_Warrior"),
        ...["Skeleton_Warrior_Helmet", "Skeleton_Warrior_Cloak", "Skeleton_Axe", "Skeleton_Shield_Large_A"],
      ),
    },
  ),
  ...kind(
    "necromancers.caller",
    dead({
      parts: body("Skeleton_Mage", ...skull("Skeleton_Mage", "Skull"), "Skeleton_Staff"),
      paint: [...cloth(WINE, "#2f3a4a"), ["#837c76", "faction"]],
      moves: STAFF,
    }),
    {
      parts: body("Skeleton_Mage", ...skull("Skeleton_Mage", "Skull"), "Skeleton_Mage_Hat", "Skeleton_Staff"),
    },
    { paint: cloth(WINE, "faction") },
  ),
  ...kind(
    "necromancers.reaper",
    dead({
      parts: body(
        "Skeleton_Warrior",
        ...skull("Skeleton_Rogue"),
        "Skeleton_Rogue_Hood",
        "Skeleton_Rogue_Cape",
        "2H_Axe",
      ),
      paint: [...cloth(WINE, "#262b38"), ["#4a6678", "faction"], ["#727e86", "#aab4c4"]],
      size: [1.1, 1.16],
      moves: TWO_HANDS,
    }),
    { paint: cloth(WINE, "#1d5f5a") },
    { paint: cloth(WINE, "faction") },
  ),
]);

export const models: ModelsLook = {
  kit: "kit.bin",
  moves: {
    idle: { clip: "Idle" },
    move: { clip: "Running_A" },
    strike: { clip: "1H_Melee_Attack_Slice_Diagonal", hit: 0.42 },
    kick: { clip: "Unarmed_Melee_Attack_Kick", hit: 0.4 },
    hurt: { clip: "Hit_A" },
    fall: { clip: "Death_A" },
    win: { clip: "Cheer" },
    lose: { clip: "Blocking" },
  },
  figures,
  obstacles: {
    barrel: { thing: "keg", size: 0.8, paint: [["#92513d", "#c0392b"]] },
    wall: { thing: "wall_half", size: [0.92, 0.42], turn: 90 },
    crates: { thing: "crates_stacked", size: 0.7 },
    pillar: { thing: "pillar", size: [0.72, 0.6] },
  },
};
