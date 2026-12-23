// Rule module: low ground changes its terrain on a calendar and changes back (GAME_DESIGN §4.3). Everything follows
// from the day, so nothing about it stands in the state, and anyone can look ahead.
import type { TerrainCycleDef } from "../../story/types.ts";
import type { Field, FieldMap } from "../map.ts";
import { type Rules, unitDef } from "../rules.ts";

export const cycleOf = (rules: Rules): TerrainCycleDef | null =>
  rules.modules.find(({ module }) => module === "terrainCycle") ?? null;

/** Up to which height the ground is changed on this day, null = nowhere. */
export function levelOn({ first, every, days, height, rise, most }: TerrainCycleDef, day: number) {
  const since = day - first;
  if (since < 0 || since % every >= days) return null;
  const times = Math.floor(since / every);
  return rise ? Math.min(most ?? Infinity, height + Math.floor(times / rise)) : height;
}

export type Phase = {
  /** Whether the ground is changed today. */
  readonly on: boolean;
  /** Days until that ends or begins, at least 1. */
  readonly days: number;
  /** How high it reaches, now or the next time. */
  readonly level: number;
};

/** What the calendar says on a day. */
export function phaseOn(def: TerrainCycleDef, day: number): Phase {
  const now = levelOn(def, day);
  let days = 1;
  // One cycle is enough to meet the next change
  while ((levelOn(def, day + days) === null) === (now === null)) days++;
  return { on: now !== null, days, level: now ?? levelOn(def, day + days) ?? def.height };
}

/** What `field` becomes while the ground is changed up to `level`. The same object if it stays as it is. */
export function changedField(def: TerrainCycleDef, field: Field, level: number): Field {
  const terrain = field.height <= level ? def.to[field.terrain] : undefined;
  return terrain === undefined || terrain === field.terrain ? field : { ...field, terrain };
}

// Worked out once for each map and level: everything on the world map asks for it
const changed = new WeakMap<
  TerrainCycleDef,
  Map<string, { readonly from: FieldMap; readonly to: FieldMap }>
>();

/** The map of a world on this day. */
export function fieldsOn(rules: Rules, world: string, fields: FieldMap, day: number): FieldMap {
  const def = cycleOf(rules);
  const level = def && levelOn(def, day);
  if (!def || level === null) return fields;
  const known = changed.get(def) ?? new Map();
  changed.set(def, known);
  const key = `${world} ${level}`;
  const before = known.get(key);
  if (before?.from === fields) return before.to;
  const to: FieldMap = new Map([...fields].map(([hex, field]) => [hex, changedField(def, field, level)]));
  known.set(key, { from: fields, to });
  return to;
}

/** Whether the ground on which a field lies is changed right now. */
export const isChanged = (def: TerrainCycleDef, original: Field, day: number): boolean => {
  const level = levelOn(def, day);
  return level !== null && changedField(def, original, level) !== original;
};

/** `terrain` is what the ground has become. Whoever has costs of their own for it knows how to live there. */
export function harmed<T extends { readonly unit: string; readonly health: number }>(
  rules: Rules,
  { harm }: TerrainCycleDef,
  one: T,
  terrain: string,
): T {
  const { moveCosts = {}, health: most } = unitDef(rules, one.unit);
  if (harm === 0 || moveCosts[terrain] !== undefined || one.health <= 1) return one;
  return { ...one, health: Math.max(1, one.health - Math.ceil((most * harm) / 100)) };
}
