// Who sees what on the world map (GAME_DESIGN §4.2): unexplored, explored, in sight.
import { distance, type HexKey, hexKey } from "../hex.ts";
import type { FieldMap } from "../map.ts";
import { heroDefOf, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { fieldAt, type WorldState, worldFields } from "./state.ts";

/** Hexes in sight right now. Whoever stands higher sees further, by one hex for each level. */
export function inSight(rules: Rules, world: WorldState, faction: FactionId): Set<HexKey> {
  const eyes = world.heroes
    .filter((hero) => hero.faction === faction)
    .map(({ hex, unit }) => ({
      hex,
      far: heroDefOf(rules, unit).sight + (fieldAt(rules, world, hex)?.height ?? 0),
    }));
  const seen = new Set<HexKey>();
  for (const [key, field] of worldFields(rules, world)) {
    if (eyes.some(({ hex, far }) => distance(hex, field.hex) <= far)) seen.add(key);
  }
  return seen;
}

/** The part of the map that a faction has ever seen. */
export function knownFields(rules: Rules, world: WorldState, faction: FactionId): FieldMap {
  const explored = new Set(world.explored[faction] ?? []);
  return new Map([...worldFields(rules, world)].filter(([key]) => explored.has(key)));
}

/** The same world after `faction` has looked around. The very same object if there was nothing new. */
export function explore(rules: Rules, world: WorldState, faction: FactionId): WorldState {
  const known = world.explored[faction] ?? [];
  const before = new Set(known);
  const added = [...inSight(rules, world, faction)].filter((key) => !before.has(key));
  if (added.length === 0) return world;
  return { ...world, explored: { ...world.explored, [faction]: [...known, ...added] } };
}

/** Everyone else in sight. */
export function strangersInSight(rules: Rules, world: WorldState, faction: FactionId): Set<string> {
  const seen = inSight(rules, world, faction);
  return new Set(
    world.heroes.filter((hero) => hero.faction !== faction && seen.has(hexKey(hero.hex))).map(({ id }) => id),
  );
}
