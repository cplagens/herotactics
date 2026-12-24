// The loaded story as the rules see it: without texts and look, so that neither can influence a game.
import type {
  BuildingDef,
  FindDef,
  HeroDef,
  ObstacleDef,
  SkillDef,
  SpellDef,
  StoryPack,
  TerrainDef,
  UnitDef,
  WorldDef,
  WorldRecipeDef,
} from "../story/types.ts";

export type Rules = Omit<StoryPack, "texts" | "look">;

/** Units and heroes. An unknown id means a broken pack or save, not an illegal command: hence an exception. */
export function unitDef(rules: Rules, id: string): UnitDef {
  return heroDef(rules, id) ?? find("unit", rules.units, id);
}

/** Undefined for an ordinary unit. */
export function heroDef(rules: Rules, id: string): HeroDef | undefined {
  return byId(rules.heroes).get(id);
}

/** For whoever is known to be a hero. */
export function heroDefOf(rules: Rules, id: string): HeroDef {
  return find("hero", rules.heroes, id);
}

export function findBuilding(rules: Rules, id: string): BuildingDef {
  return find("building", rules.buildings, id);
}

export function findDef(rules: Rules, id: string): FindDef {
  return find("find", rules.finds, id);
}

export function findSkill(rules: Rules, id: string): SkillDef {
  return find("skill", rules.skills, id);
}

export function findWorld(rules: Rules, id: string): WorldDef {
  return find("world", rules.worlds, id);
}

/** What can be played on the world map: drawn by hand, or anew for each game. */
export const worldsOf = (rules: Rules): readonly (WorldDef | WorldRecipeDef)[] => [
  ...rules.worlds,
  ...rules.recipes,
];

/** Undefined for a world drawn by hand. */
export function findRecipe(rules: Rules, id: string): WorldRecipeDef | undefined {
  return byId(rules.recipes).get(id);
}

export function spellDef(rules: Rules, id: string): SpellDef {
  return find("spell", rules.spells, id);
}

export function resourceRole(rules: Rules, id: string): Rules["resources"][number]["role"] {
  return find("resource", rules.resources, id).role;
}

export function terrainDef(rules: Rules, id: string): TerrainDef {
  return find("terrain", rules.terrain, id);
}

export function obstacleDef(rules: Rules, id: string): ObstacleDef {
  return find("obstacle", rules.obstacles ?? [], id);
}

/** Points this unit pays to enter the terrain, null = it cannot. */
export function moveCostOf(rules: Rules, unit: string, terrain: string): number | null {
  return unitDef(rules, unit).moveCosts?.[terrain] ?? terrainDef(rules, terrain).moveCost;
}

function find<T extends { readonly id: string }>(kind: string, list: readonly T[], id: string): T {
  const entry = byId(list).get(id);
  if (!entry) throw new Error(`Unknown ${kind} "${id}"`);
  return entry;
}

// The battle AI asks thousands of times for each command. A pack never changes once it is loaded
const known = new WeakMap<object, ReadonlyMap<string, unknown>>();

function byId<T extends { readonly id: string }>(list: readonly T[]): ReadonlyMap<string, T> {
  const before = known.get(list) as ReadonlyMap<string, T> | undefined;
  if (before) return before;
  // The first one counts, as in a search
  const entries = new Map([...list].reverse().map((entry) => [entry.id, entry]));
  known.set(list, entries);
  return entries;
}
