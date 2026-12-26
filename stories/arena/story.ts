// The Arena: only battles, no world map. Factions, reasons and values: docs/stories/arena.md
import type { StoryPack } from "../../src/story/types.ts";
import { boards, boons, items, ladder } from "./arenas.ts";
import { bosses } from "./factions/bosses.ts";
import { orders } from "./factions/orders.ts";
import { units } from "./factions/units.ts";
import { lessons, maps } from "./lessons.ts";
import { models } from "./look/models.ts";
import { music } from "./look/music.ts";
import { sounds } from "./look/sounds.ts";
import { theme } from "./look/theme.ts";
import { puzzleMaps, puzzles } from "./puzzles.ts";
import { obstacles, terrain } from "./terrain.ts";
import { de } from "./texts/de.ts";
import { en } from "./texts/en.ts";

export default {
  id: "arena",
  version: "0.1.0",
  engine: 1,
  resources: [
    { id: "coins", role: "money" },
    { id: "timber", role: "build" },
    { id: "gems", role: "rare" },
    { id: "seals", role: "rare" },
  ],
  terrain,
  obstacles,
  factions: Object.keys(ladder.armies).map((id) => ({ id, orders: orders[id as keyof typeof orders] })),
  units: [...units, ...Object.values(bosses)],
  spells: [],
  heroes: [],
  skills: [],
  maps: [...maps, ...puzzleMaps],
  boards,
  items,
  boons,
  battles: [...lessons, ...puzzles],
  ladders: [ladder],
  outposts: [],
  finds: [],
  buildings: [],
  worlds: [],
  recipes: [],
  modules: [],
  texts: { en, de },
  look: { theme, assets: {}, models, sounds, music },
} satisfies StoryPack;
