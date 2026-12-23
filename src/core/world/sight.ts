// Who sees what on the world map (GAME_DESIGN §4.2): unexplored, explored, in sight. And what they remember of it.
import { distance, type Hex, type HexKey, hexKey } from "../hex.ts";
import type { FieldMap } from "../map.ts";
import { findBuilding, findSkill, heroDefOf, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { REGION } from "./regions.ts";
import { type City, fieldAt, type Memory, type WorldState, worldFields } from "./state.ts";

const CITY_SIGHT = 4;

/** Hexes in sight right now. Whoever stands higher sees further, by one hex for each level. */
export function inSight(rules: Rules, world: WorldState, faction: FactionId): Set<HexKey> {
  const eyes = [
    ...world.heroes
      .filter((hero) => hero.faction === faction)
      .map(({ hex, unit, skills }) => ({
        hex,
        far: skills.reduce(
          (far, id) => far + (findSkill(rules, id).sight ?? 0),
          heroDefOf(rules, unit).sight + (fieldAt(rules, world, hex)?.height ?? 0),
        ),
      })),
    ...world.cities
      .filter((city) => city.faction === faction)
      .map(({ hex, buildings }) => ({
        hex,
        far: buildings.reduce((far, id) => far + (findBuilding(rules, id).sight ?? 0), CITY_SIGHT),
      })),
    ...world.outposts.filter(({ owner }) => owner === faction).map(({ hex }) => ({ hex, far: REGION })),
  ];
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
  return discover(world, faction, inSight(rules, world, faction));
}

/** `faction` learns how these hexes look right now, wherever they are. */
export function discover(world: WorldState, faction: FactionId, seen: ReadonlySet<HexKey>): WorldState {
  const known = world.explored[faction] ?? [];
  const before = new Set(known);
  const added = [...seen].filter((key) => !before.has(key));
  const after = remember(world, faction, seen);
  if (added.length === 0) return after;
  return { ...after, explored: { ...world.explored, [faction]: [...known, ...added] } };
}

const NOTHING: Memory = { cities: [], outposts: [], guards: [], finds: [] };

export const memoryOf = (world: WorldState, faction: FactionId): Memory =>
  world.remembered[faction] ?? NOTHING;

/** What `faction` knows of the places on these hexes is now up to date. The very same object if it was before. */
export function remember(world: WorldState, faction: FactionId, seen: ReadonlySet<HexKey>): WorldState {
  const old = memoryOf(world, faction);
  const next: Memory = {
    cities: updated(old.cities, world.cities.map(fromOutside), seen),
    outposts: updated(old.outposts, world.outposts, seen),
    guards: updated(old.guards, world.guards, seen),
    finds: updated(old.finds, world.finds, seen),
  };
  const same = (Object.keys(next) as (keyof Memory)[]).every((kind) => next[kind] === old[kind]);
  return same ? world : { ...world, remembered: { ...world.remembered, [faction]: next } };
}

/** After every command: whatever somebody does, everyone in whose sight it is notices. */
export const everyoneLooks = (rules: Rules, world: WorldState): WorldState =>
  world.factions.reduce((now, faction) => remember(now, faction, inSight(rules, now, faction)), world);

/** One sees that there is a city, and whose it is. */
const fromOutside = (city: City): City => ({ ...city, buildings: [], site: null, recruited: false });

function updated<T extends { readonly hex: Hex }>(
  old: readonly T[],
  now: readonly T[],
  seen: ReadonlySet<HexKey>,
): readonly T[] {
  const kept = old.filter(({ hex }) => !seen.has(hexKey(hex)));
  const fresh = now.filter(({ hex }) => seen.has(hexKey(hex)));
  // By content: after loading a save, equal places are no longer the same objects
  const known = new Set(old.map((one) => JSON.stringify(one)));
  const same =
    kept.length + fresh.length === old.length && fresh.every((one) => known.has(JSON.stringify(one)));
  return same ? old : [...kept, ...fresh];
}

/** Everyone else in sight. Guards stay where they are, so whoever has seen them once knows of them. */
export function strangersInSight(rules: Rules, world: WorldState, faction: FactionId): Set<string> {
  const seen = inSight(rules, world, faction);
  return new Set([
    ...world.heroes
      .filter((hero) => hero.faction !== faction && seen.has(hexKey(hero.hex)))
      .map(({ id }) => id),
    ...memoryOf(world, faction).guards.map(({ id }) => id),
  ]);
}
