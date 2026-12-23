// The Great Ebb. World, names and reasons: docs/stories/great-ebb.md
import type { StoryPack } from "../../src/story/types.ts";
import { battles } from "./battles.ts";
import { buildings } from "./buildings.ts";
import { deepfolk, deepfolkHeroes, deepfolkSpells, deepfolkUnits } from "./factions/deepfolk.ts";
import { drowned, drownedUnits } from "./factions/drowned.ts";
import { league, leagueHeroes, leagueSpells, leagueUnits } from "./factions/league.ts";
import { saltorder, saltorderHeroes, saltorderSpells, saltorderUnits } from "./factions/saltorder.ts";
import { finds } from "./finds.ts";
import { assets } from "./look/assets.ts";
import { figures } from "./look/figures/index.ts";
import { theme } from "./look/theme.ts";
import { newShores } from "./maps/newShores.ts";
import { practiceMaps } from "./maps/practice.ts";
import { shoals, shoalsFlooded } from "./maps/shoals.ts";
import { threeBanners } from "./maps/threeBanners.ts";
import { threeFords } from "./maps/threeFords.ts";
import { modules } from "./modules.ts";
import { outposts } from "./outposts.ts";
import { resources } from "./resources.ts";
import { skills } from "./skills.ts";
import { terrain } from "./terrain.ts";
import { de } from "./texts/de.ts";
import { en } from "./texts/en.ts";

export default {
  id: "great-ebb",
  version: "0.1.0",
  engine: 1,
  resources,
  terrain,
  factions: [league, deepfolk, saltorder, drowned],
  units: [...leagueUnits, ...deepfolkUnits, ...saltorderUnits, ...drownedUnits],
  spells: [...leagueSpells, ...deepfolkSpells, ...saltorderSpells],
  heroes: [...leagueHeroes, ...deepfolkHeroes, ...saltorderHeroes],
  skills,
  maps: [shoals, shoalsFlooded, ...practiceMaps],
  battles,
  outposts,
  finds,
  buildings,
  worlds: [threeFords],
  recipes: [newShores, threeBanners],
  modules,
  texts: { en, de },
  look: { theme, assets, figures },
} satisfies StoryPack;
