// Regions (GAME_DESIGN §4.2): every outpost and every city has the land around it, up to the next one.
import { distance, type Hex, type HexKey, hexKey } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { cityOn, outpostOn, type WorldState, worldFields } from "./state.ts";

/** How far a region reaches. */
export const REGION = 3;

/**
 * For each hex the place its region belongs to; hexes too far from any place belong to nobody. Between two places
 * the nearer one counts, a city before an outpost. Works on what is known: with a view, only known places count.
 */
export function regionsOf(rules: Rules, world: WorldState): ReadonlyMap<HexKey, Hex> {
  const places = [...world.cities, ...world.outposts].map(({ hex }) => hex);
  const regions = new Map<HexKey, Hex>();
  for (const { hex, terrain } of worldFields(rules, world).values()) {
    if (terrainDef(rules, terrain).moveCost === null) continue;
    let nearest: Hex | null = null;
    let least = REGION + 1;
    for (const place of places) {
      const far = distance(hex, place);
      if (far < least) [nearest, least] = [place, far];
    }
    if (nearest) regions.set(hexKey(hex), nearest);
  }
  return regions;
}

/** Whose land each hex is, without those of nobody. */
export function territoryOf(rules: Rules, world: WorldState): ReadonlyMap<HexKey, FactionId> {
  const territory = new Map<HexKey, FactionId>();
  for (const [key, place] of regionsOf(rules, world)) {
    const owner = cityOn(world, place)?.faction ?? outpostOn(world, place)?.owner;
    if (owner) territory.set(key, owner);
  }
  return territory;
}
