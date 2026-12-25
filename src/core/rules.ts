// The loaded story as the rules see it: without texts and look, so that neither can influence a game.
import type {
  BuildingDef,
  FindDef,
  HeroDef,
  ItemDef,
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
  return heroDef(rules, id) ?? byId(rules.units).get(id) ?? equipped(rules, id);
}

const CARRIES = "+";
/** A unit that carries something is one of its own for the rules: "archer+boots". Nothing else has to know of it. */
export const wearing = (unit: string, item: string | null): string =>
  item === null ? unit : `${unit}${CARRIES}${item}`;
/** Without what it carries: for names and pictures. */
export const kindOf = (unit: string): string => unit.split(CARRIES)[0] ?? unit;
/** Null: it carries nothing. */
export const itemOf = (unit: string): string | null => unit.split(CARRIES)[1] ?? null;

export const itemDef = (rules: Rules, id: string): ItemDef => find("item", rules.items ?? [], id);

const armed = new WeakMap<object, Map<string, UnitDef>>();
function equipped(rules: Rules, id: string): UnitDef {
  const all = armed.get(rules.units) ?? new Map<string, UnitDef>();
  armed.set(rules.units, all);
  const before = all.get(id);
  if (before) return before;
  const [unit, item] = [find("unit", rules.units, kindOf(id)), itemOf(id)];
  if (item === null) throw new Error(`Unknown unit "${id}"`);
  const {
    health = 0,
    attack = 0,
    armour = 0,
    speed = 0,
    range = 0,
    initiative = 0,
    ability,
  } = itemDef(rules, item);
  const abilities = [...(unit.abilities ?? []), ...(ability ? [ability] : [])];
  const def: UnitDef = {
    ...unit,
    id,
    health: Math.max(1, unit.health + health),
    attack: Math.max(1, unit.attack + attack),
    armour: Math.max(0, unit.armour + armour),
    speed: Math.max(1, unit.speed + speed),
    range: unit.range + range,
    initiative: Math.max(0, unit.initiative + initiative),
    // Last, because commands name abilities by position
    ...(abilities.length > 0 && { abilities }),
  };
  all.set(id, def);
  return def;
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
