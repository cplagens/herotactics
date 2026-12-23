// Where the AI had better not wake up tomorrow: it reads the forecast of the terrain cycle, as people do.
import { type Hex, hexKey } from "../../core/hex.ts";
import { changedField, cycleOf, harmed, levelOn } from "../../core/modules/terrainCycle.ts";
import type { Rules } from "../../core/rules.ts";
import { cityOn, type Hero, originalFields, type WorldState } from "../../core/world/state.ts";

/** Whether the ground there will hurt the hero or a squad on the coming morning. */
export function hurtsTomorrow(rules: Rules, world: WorldState, hero: Hero, hex: Hex): boolean {
  const def = cycleOf(rules);
  const level = def && levelOn(def, world.day + 1);
  const field = originalFields(rules, world).get(hexKey(hex));
  if (!def || level === null || !field || cityOn(world, hex)?.faction === hero.faction) return false;
  const later = changedField(def, field, level);
  if (later === field) return false;
  return [hero, ...hero.squads].some((one) => harmed(rules, def, one, later.terrain) !== one);
}
