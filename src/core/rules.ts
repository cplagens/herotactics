// The loaded story as the rules see it: without texts and look, so that neither can influence a game.
import type { StoryPack, TerrainDef, UnitDef } from "../story/types.ts";

export type Rules = Omit<StoryPack, "texts" | "look">;

/** An unknown id means a broken pack or save, not an illegal command: hence an exception. */
export function unitDef(rules: Rules, id: string): UnitDef {
  return find("unit", rules.units, id);
}

export function terrainDef(rules: Rules, id: string): TerrainDef {
  return find("terrain", rules.terrain, id);
}

function find<T extends { readonly id: string }>(kind: string, list: readonly T[], id: string): T {
  const entry = list.find((candidate) => candidate.id === id);
  if (!entry) throw new Error(`Unknown ${kind} "${id}"`);
  return entry;
}
