// The leaders of the factions: the largest of all, with a crown, and more gold than anybody else.
import type { PartDef } from "../../../src/story/figure.ts";
import type { ModelDef } from "../../../src/story/model.ts";
import {
  BLUE,
  body,
  cloth,
  DEVIL,
  dead,
  devil,
  dwarf,
  elf,
  GOLD,
  human,
  orc,
  PINK,
  PURPLE,
  RED,
  STAFF,
  shine,
  skull,
  steel,
  TWO_HANDS,
  WINE,
} from "./peoples.ts";
import { boulders, crown, hammer, spikes } from "./unlocked.ts";

/** Goes with heavy steps. */
const SLOW = { move: { clip: "Walking_A" } };
const collar = (paint: `#${string}` | "faction"): PartDef[] => spikes(paint, 0.4);

export const leaders: Record<string, ModelDef> = {
  "unit.humans.king": human({
    parts: body("Knight", "Knight_Head", "Knight_Cape", "2H_Sword"),
    paint: [...steel("#c9ced6"), ...cloth(RED, "faction"), ["#6b625c", GOLD], ["#7f898e", GOLD]],
    extra: [...crown(GOLD), ...boulders(GOLD)],
    size: [1.62, 1.7],
    moves: { ...TWO_HANDS, ...SLOW },
  }),
  "unit.orcs.warlord": orc({
    parts: body("Barbarian", "Barbarian_Head", "Barbarian_Hat", "Barbarian_Cape", "2H_Axe"),
    paint: [...cloth(BLUE, "faction"), ["#d0d8db", GOLD]],
    extra: [...spikes("#f5ecd2", 0.7), ...boulders("#5a4634")],
    size: [1.8, 1.62],
    moves: { ...TWO_HANDS, ...SLOW },
  }),
  "unit.darkelves.queen": elf({
    parts: body("Mage", "Mage_Head", "Mage_Cape", "2H_Staff"),
    paint: [
      ...cloth(PURPLE, "#241f33"),
      ...cloth(PINK, "faction"),
      ["#4eae71", "#d59bff"],
      ["#9aa6ac", GOLD],
      ["#737c81", GOLD],
    ],
    extra: [...crown("#d59bff"), ...collar("faction")],
    size: [1.45, 1.75],
    moves: { ...STAFF, ...SLOW },
    halos: shine("#b878ff", [0, 0.95, 0], "handslot.r", 1.5),
  }),
  "unit.demons.overlord": devil(1.3)({
    parts: body("Barbarian", "Barbarian_Head", "Barbarian_Cape", "2H_Axe"),
    paint: [...cloth(BLUE, DEVIL), ["#d0d8db", "#ffb04a"], ["#727e86", "#5a4347"], ["#6d5e55", "#3a1518"]],
    extra: [...spikes("#ffb04a", 0.8), ...boulders("#5c1a16")],
    size: [1.72, 1.7],
    moves: { ...TWO_HANDS, ...SLOW, cast: { clip: "Cheer", hit: 0.4 } },
    halos: shine("#ff6a2a", [0, 0.6, 0], "handslot.r", 1.6),
  }),
  "unit.dwarves.runelord": dwarf("#eee8dc")({
    parts: body("Knight", "Barbarian_Head", "Knight_Cape"),
    paint: [...steel("#4b5c74"), ...cloth(RED, "faction"), ["#6b625c", GOLD], ["#7f898e", GOLD]],
    extra: [...crown(GOLD), ...boulders("#4b5c74"), ...hammer(GOLD)],
    size: [1.85, 1.36],
    moves: { ...TWO_HANDS, idle: { clip: "Idle" }, ...SLOW },
    halos: shine("#6fd6ff", [0, 0.82, 0], "handslot.r", 1.5),
  }),
  "unit.necromancers.deathking": dead({
    parts: body(
      "Skeleton_Warrior",
      ...skull("Skeleton_Warrior"),
      "Skeleton_Warrior_Cloak",
      "Skeleton_Rogue_Cape",
      "2H_Sword",
    ),
    paint: [...cloth(WINE, "faction"), ["#67605a", "#2a3140"], ["#98a4aa", "#7dffe6"]],
    extra: [...crown("#7dffe6"), ...spikes("#e6dcc4", 0.6)],
    size: [1.62, 1.68],
    moves: { ...TWO_HANDS, ...SLOW },
    halos: shine("#5affd6", [0, 1.1, 0], "handslot.r", 1.5),
  }),
};
