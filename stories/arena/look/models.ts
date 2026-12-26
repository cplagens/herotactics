// How everybody looks: put together from the parts of look/kit.bin (docs/ASSETS.md), painted anew, with some additions of
// our own. Higher ranks are bigger and carry more.
import type { Vec } from "../../../src/story/figure.ts";
import type { ModelDef, ModelsLook, ThingDef } from "../../../src/story/model.ts";
import type { Colour } from "../../../src/story/types.ts";
import { leaders } from "./bosses.ts";
import { effects } from "./effects.ts";
import { moods } from "./moods.ts";
import {
  BASH,
  BLUE,
  BONE,
  body,
  CROSSBOW,
  cloth,
  DEVIL,
  dead,
  devil,
  dwarf,
  elf,
  GOLD,
  GREEN,
  HAIR,
  hair,
  human,
  kind,
  ONE_HAND,
  ORC,
  orc,
  PINK,
  PURPLE,
  RED,
  STAB,
  STAFF,
  shine,
  skin,
  skull,
  steel,
  THROW,
  TWO_HANDS,
  TWO_WEAPONS,
  tail,
  WINE,
} from "./peoples.ts";
import { unlocked } from "./unlocked.ts";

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
      halos: shine("#ffe28a"),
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
      halos: shine("#9be85a"),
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
      halos: shine("#b878ff", [0, 0.68, 0]),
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
      halos: shine("#ff8a3a", [0, 0.1, 0]),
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
      halos: shine("#ff5a3a"),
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
      halos: shine("#6fd6ff"),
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
      halos: shine("#5affd6"),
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

/** A great crossbow on a post. Its string is drawn as long as there is a bolt on it, and the second one waits beside it. */
function ballista(bolts: number): ThingDef {
  const limb = (paint: Colour, from: Vec, to: Vec, width: readonly [number, number]) =>
    ({ shape: "limb", bone: "", paint, from, to, width }) as const;
  const hook: Vec = bolts > 0 ? [-0.45, 0.98, 0] : [0.24, 0.98, 0];
  const bolt = (from: Vec, to: Vec) => [
    limb("#e8d0a0", from, to, [0.05, 0.05]),
    limb("#d0d8db", to, [to[0] * 1.32, to[1] + (to[1] - from[1]) * 0.2, to[2]], [0.11, 0.01]),
  ];
  return {
    ...{ shines: true, turn: 0 },
    extra: [
      { shape: "tube", bone: "", paint: "#5a3a2c", from: [0, 0, 0], to: [0, 0.14, 0], width: [0.62, 0.56] },
      limb("#8a5a3a", [0, 0.1, 0], [0, 0.85, 0], [0.2, 0.15]),
      limb("#96643c", [-0.85, 0.82, 0], [0.62, 0.92, 0], [0.13, 0.12]),
      ...[-1, 1].flatMap((side) => [
        limb("#737c81", [0.5, 0.95, 0], [0.42, 0.98, side * 0.5], [0.11, 0.08]),
        limb("#737c81", [0.42, 0.98, side * 0.5], [0.2, 0.98, side * 0.9], [0.08, 0.05]),
        limb("#efe6d0", [0.2, 0.98, side * 0.9], hook, [0.025, 0.025]),
      ]),
      ...(bolts > 0 ? bolt([-0.45, 1.04, 0], [0.7, 1.08, 0]) : []),
      ...(bolts > 1 ? bolt([-0.3, 0.1, 0.62], [-0.3, 1.1, 0.42]) : []),
    ],
  };
}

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
  figures: { ...figures, ...unlocked, ...leaders },
  obstacles: {
    barrel: { thing: "keg", size: 0.8, shines: true, paint: [["#92513d", "#c0392b"]] },
    wall: { thing: "wall_half", size: [0.92, 0.42], turn: 90 },
    // Two rows of pointed logs, so that it looks like a wall from its narrow side as well
    palisade: {
      turn: 0,
      extra: [
        ...[-0.7, -0.42, -0.14, 0.14, 0.42, 0.7].flatMap((z, index) => {
          const paint = index % 2 === 0 ? ("#b07a4a" as const) : ("#96643c" as const);
          return [-0.24, 0.02, 0.27].map((x, row) => {
            const high = 1.05 + ((index + row) % 3) * 0.13;
            return {
              ...{ shape: "limb" as const, bone: "", paint },
              ...{ from: [x, 0, z] as const, to: [x, high, z] as const, width: [0.17, 0.13] as const },
            };
          });
        }),
        ...[-0.4, 0.42].flatMap((x) =>
          [0.35, 0.85].map((up) => ({
            ...{ shape: "limb" as const, bone: "", paint: "#5a3a2c" as const, width: [0.06, 0.06] as const },
            ...{ from: [x, up, -0.8] as const, to: [x, up, 0.8] as const },
          })),
        ),
      ],
    },
    crates: { thing: "crates_stacked", size: 0.7, shines: true },
    // A stump of a post with a long handle and a red knob
    "spike-lever": {
      ...{ thing: "box_small", size: [0.5, 0.35], turn: 20, shines: true },
      extra: [
        {
          shape: "limb",
          bone: "",
          paint: "#98a4aa",
          from: [0, 0.3, 0],
          to: [0.55, 1.35, 0],
          width: [0.09, 0.07],
        },
        { shape: "ball", bone: "", paint: "#c0392b", at: [0.6, 1.45, 0], size: [0.19, 0.19, 0.19] },
        {
          shape: "tube",
          bone: "",
          paint: "#737c81",
          from: [0, 0.3, -0.24],
          to: [0, 0.3, 0.24],
          width: [0.2, 0.2],
        },
      ],
    },
    pillar: { thing: "pillar", size: [0.72, 0.6] },
    // A thick post with spikes to all sides, three rows of them: dangerous from wherever one comes
    "thorn-post": {
      shines: true,
      turn: 0,
      extra: [
        { shape: "limb", bone: "", paint: "#5a3a2c", from: [0, 0, 0], to: [0, 1.5, 0], width: [0.3, 0.24] },
        { shape: "tube", bone: "", paint: "#737c81", from: [0, 1.4, 0], to: [0, 1.52, 0], width: [0.3, 0.3] },
        ...[0.4, 0.8, 1.2].flatMap((up, row) =>
          [0, 1, 2, 3, 4, 5].map((index) => {
            const angle = ((index + row / 2) * Math.PI) / 3;
            const [x, z] = [Math.cos(angle), Math.sin(angle)];
            return {
              ...{
                shape: "limb" as const,
                bone: "",
                paint: "#d0d8db" as const,
                width: [0.08, 0.01] as const,
              },
              ...{ from: [x * 0.22, up, z * 0.22] as const, to: [x * 0.66, up + 0.08, z * 0.66] as const },
            };
          }),
        ),
      ],
    },
    ballista: ballista(2),
    "ballista-last": ballista(1),
    "ballista-empty": ballista(0),
    // Bars on all six sides, and somebody who waits behind them
    cage: {
      ...{ shines: true, turn: 0 },
      extra: [
        ...[0.06, 1.62].map((up) => ({
          ...{ shape: "tube" as const, bone: "", paint: "#5a3a2c" as const },
          ...{ from: [0, up - 0.06, 0] as const, to: [0, up + 0.06, 0] as const },
          width: [0.68, 0.68] as const,
        })),
        ...Array.from({ length: 12 }, (_, index) => {
          const [x, z] = [Math.cos((index * Math.PI) / 6), Math.sin((index * Math.PI) / 6)];
          return {
            ...{ shape: "limb" as const, bone: "", paint: "#98a4aa" as const },
            ...{ from: [x * 0.6, 0.1, z * 0.6] as const, to: [x * 0.6, 1.6, z * 0.6] as const },
            width: [0.045, 0.045] as const,
          };
        }),
        { shape: "ball", bone: "", paint: GOLD, at: [0, 1.74, 0], size: [0.16, 0.16, 0.16] },
        { shape: "limb", bone: "", paint: "#8a6a50", from: [0, 0.1, 0], to: [0, 0.75, 0], width: [0.3, 0.2] },
        { shape: "ball", bone: "", paint: "#e0b896", at: [0, 0.98, 0], size: [0.22, 0.24, 0.22] },
      ],
    },
    // Not to be taken for a keg: dark violet, with gold on it and beside it
    chest: {
      ...{ thing: "chest_gold", size: 0.95, turn: 25, shines: true },
      paint: [
        ["#9b5a45", "#5d3a8e"],
        ["#98a4aa", GOLD],
      ],
      extra: [
        [0.5, 0.42],
        [-0.55, 0.3],
        [0.2, 0.62],
        [-0.25, 0.58],
      ].map(([x = 0, z = 0]) => ({
        ...{ shape: "ball" as const, bone: "", paint: GOLD },
        ...{ at: [x, 0.05, z] as const, size: [0.13, 0.04, 0.13] as const },
      })),
    },
  },
  effects,
  moods,
  // Steel, bright and dark, and what we have painted golden
  metals: ["#98a4aa", "#737c81", "#d0d8db", GOLD],
};
