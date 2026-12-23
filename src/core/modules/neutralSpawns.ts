// Rule module: what the terrain cycle leaves behind (GAME_DESIGN §4.3). Places to find on the ground it had changed,
// some of them guarded. With the next cycle they are gone again.
import type { NeutralSpawnsDef } from "../../story/types.ts";
import { groundCost } from "../ground.ts";
import { distance, type Hex, hexKey, reachable, sameHex } from "../hex.ts";
import type { Rng } from "../rng.ts";
import { type Rules, unitDef } from "../rules.ts";
import { remember } from "../world/sight.ts";
import {
  cityOn,
  type Find,
  findOn,
  type Guard,
  guardOn,
  heroOn,
  originalFields,
  outpostOn,
  type WorldState,
} from "../world/state.ts";
import { cycleOf, isChanged, levelOn } from "./terrainCycle.ts";

/** Nothing appears closer to a city, so that nobody has it before their door. */
const FROM_CITY = 4;
const APART = 3;

export const spawnsOf = (rules: Rules): NeutralSpawnsDef | null =>
  rules.modules.find((one) => one.module === "neutralSpawns") ?? null;

/** Whether this is a morning on which something appears. */
export function appearsOn(rules: Rules, day: number): boolean {
  const cycle = cycleOf(rules);
  if (!cycle || !spawnsOf(rules)) return false;
  return levelOn(cycle, day - 1) !== null && levelOn(cycle, day) === null;
}

/** For everyone at once, when a new day has begun. */
export function spawnMorning(rules: Rules, world: WorldState, rng: Rng): WorldState {
  const def = spawnsOf(rules);
  const cycle = cycleOf(rules);
  if (!def || !cycle) return world;
  if (appearsOn(rules, world.day)) return announced(world, appear(rules, def, world, rng));
  const begins = levelOn(cycle, world.day) !== null && levelOn(cycle, world.day - 1) === null;
  return begins ? announced(world, vanish(world)) : world;
}

/** Everyone hears what has appeared or gone on ground they know, or nobody could plan with it. */
function announced(before: WorldState, after: WorldState): WorldState {
  const changed = [...before.finds, ...after.finds].filter(
    (find) => before.finds.includes(find) !== after.finds.includes(find),
  );
  return after.factions.reduce((world, faction) => {
    const known = new Set(world.explored[faction] ?? []);
    const heard = changed.map(({ hex }) => hexKey(hex)).filter((key) => known.has(key));
    return remember(world, faction, new Set(heard));
  }, after);
}

function vanish(world: WorldState): WorldState {
  const gone = world.finds.filter(({ passing }) => passing);
  if (gone.length === 0) return world;
  return {
    ...world,
    finds: world.finds.filter(({ passing }) => !passing),
    guards: world.guards.filter(({ hex }) => !gone.some((find) => sameHex(find.hex, hex))),
  };
}

function appear(rules: Rules, def: NeutralSpawnsDef, before: WorldState, rng: Rng): WorldState {
  let { nextId } = before;
  const finds: Find[] = [];
  const guards: Guard[] = [];
  const { first, every } = cycleOf(rules) ?? { first: 0, every: 1 };
  const times = Math.floor((before.day - first) / every);
  const army = def.armies[Math.min(times, def.armies.length - 1)] ?? [];
  let places = freePlaces(rules, before);
  while (finds.length < def.count && places.length > 0) {
    const hex = rng.pick(places);
    places = places.filter((other) => distance(other, hex) >= APART);
    if (finds.length < def.guarded && army.length > 0) {
      guards.push({
        id: `s${nextId++}`,
        faction: def.faction,
        hex,
        squads: army.map((unit) => ({
          id: `s${nextId++}`,
          unit,
          health: unitDef(rules, unit).health,
          experience: 0,
        })),
        reward: def.reward ?? {},
        match: 0,
      });
    }
    finds.push({ id: `s${nextId++}`, hex, find: rng.pick(def.finds), passing: true });
  }
  return { ...before, nextId, finds: [...before.finds, ...finds], guards: [...before.guards, ...guards] };
}

/** Ground that was changed until yesterday, that nobody stands on, and that heroes can get to. */
function freePlaces(rules: Rules, world: WorldState): Hex[] {
  const cycle = cycleOf(rules);
  const [hero] = world.heroes;
  const [city] = world.cities;
  if (!cycle || !city) return [];
  const fields = originalFields(rules, world);
  const walker = hero?.unit ?? rules.heroes[0]?.id ?? "";
  const reached = reachable(city.hex, Number.MAX_SAFE_INTEGER, (from, to) => {
    const field = fields.get(hexKey(to));
    return field ? groundCost(rules, walker, fields.get(hexKey(from)), field) : null;
  });
  const taken = [cityOn, outpostOn, guardOn, heroOn, findOn];
  return [...fields.values()]
    .filter((field) => isChanged(cycle, field, world.day - 1) && reached.has(hexKey(field.hex)))
    .map(({ hex }) => hex)
    .filter((hex) => !taken.some((on) => on(world, hex)))
    .filter((hex) => world.cities.every((one) => distance(one.hex, hex) >= FROM_CITY));
}
