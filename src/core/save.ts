// What a save contains, and how old ones are read (ARCHITECTURE §8). Where they are kept is up to `platform`.
import { activeFaction, legalCommands } from "./apply.ts";
import type { Command } from "./commands.ts";
import type { Rules } from "./rules.ts";
import type { GameState } from "./state.ts";
import { viewFor } from "./visibility.ts";

/** Goes up with every change of `GameState` that old saves do not have, together with a step in `MIGRATIONS`. */
export const SAVE_VERSION = 17;

/** The way to a state, for `npm run replay`: `commands` lead from `from` to it. */
export type Replay = { readonly from: GameState; readonly commands: readonly Command[] };

export type Save = {
  readonly format: typeof FORMAT;
  readonly saveVersion: number;
  readonly story: string;
  /** Only tells where a save comes from: ids of a story are permanent, so every later version can read it. */
  readonly storyVersion: string;
  readonly state: GameState;
  /** Null after a migration: old commands need not lead to the same state under new rules. */
  readonly replay: Replay | null;
};
const FORMAT = "herotactics-save";

type Json = { readonly [key: string]: unknown };
/** Each turns the state of one version into that of the next; the first one starts from version 1. */
const MIGRATIONS: readonly ((state: Json) => Json)[] = [
  withExperience,
  withMemory,
  withTreaties,
  withGifts,
  withDrawnMap,
  withBarriers,
  withObstacles,
  withFires,
  withTraps,
  withGoal,
  withSpoils,
  withCalls,
  withStrikes,
  withRhythm,
  withWind,
  withMist,
];

export function toSave(rules: Rules, state: GameState, replay: Replay | null): Save {
  return {
    format: FORMAT,
    saveVersion: SAVE_VERSION,
    story: rules.id,
    storyVersion: rules.version,
    state,
    replay,
  };
}

/** The interface has a text for each. `newer`: from a later version of the program. */
export type SaveError = "noSave" | "otherStory" | "newer" | "damaged";
export type ReadSave =
  { readonly ok: true; readonly save: Save } | { readonly ok: false; readonly reason: SaveError };

/** `value` comes from a file or from storage, so nothing about it is certain. */
export function readSave(rules: Rules, value: unknown): ReadSave {
  if (!isObject(value) || value.format !== FORMAT) return { ok: false, reason: "noSave" };
  const { saveVersion, story } = value;
  if (story !== rules.id) return { ok: false, reason: "otherStory" };
  if (typeof saveVersion !== "number" || !Number.isInteger(saveVersion) || saveVersion < 1) {
    return { ok: false, reason: "damaged" };
  }
  if (saveVersion > SAVE_VERSION) return { ok: false, reason: "newer" };
  try {
    if (!isObject(value.state)) return { ok: false, reason: "damaged" };
    const steps = MIGRATIONS.slice(saveVersion - 1);
    const state = steps.reduce<Json>((old, step) => step(old), value.state) as unknown as GameState;
    probe(rules, state);
    const replay = steps.length === 0 ? ((value.replay ?? null) as Replay | null) : null;
    return { ok: true, save: toSave(rules, state, replay) };
  } catch {
    return { ok: false, reason: "damaged" };
  }
}

/** Throws unless the game can go on from here: whoever is next looks at it and searches for something to do. */
function probe(rules: Rules, state: GameState): void {
  if (state.story !== rules.id) throw new Error("The state belongs to another story");
  if (!state.world && !state.battle) throw new Error("There is nothing to play");
  const factions = new Set([...Object.keys(state.controllers), activeFaction(state)]);
  for (const faction of factions) if (faction) viewFor(rules, state, faction);
  const active = activeFaction(state);
  if (active && legalCommands(rules, state, active).length === 0) throw new Error("Nothing can be done");
}

/** 1 → 2: heroes and squads learn, and there are places to find. */
function withExperience(state: Json): Json {
  const world = state.world as Json | null;
  if (!world) return state;
  const squads = (list: unknown) => (list as Json[]).map((squad) => ({ ...squad, experience: 0 }));
  const hero = (one: Json) => ({ ...one, experience: 0, skills: [], squads: squads(one.squads) });
  return {
    ...state,
    world: {
      ...world,
      finds: [],
      heroes: (world.heroes as Json[]).map(hero),
      away: (world.away as Json[]).map((one) => ({ ...one, hero: hero(one.hero as Json) })),
      guards: (world.guards as Json[]).map((guard) => ({ ...guard, squads: squads(guard.squads) })),
    },
  };
}

/** 2 → 3: the world map has a difficulty of its own, factions remember places instead of knowing how they are now, and a battle is about a hex. */
function withMemory(state: Json): Json {
  const difficulty = { ...(state.difficulty as Json), world: "normal" };
  const world = state.world as Json | null;
  if (!world) return { ...state, difficulty };
  const explored = world.explored as { readonly [faction: string]: readonly string[] };
  const memoryOf = (keys: readonly string[]) => {
    const known = (list: unknown) =>
      (list as Json[]).filter(({ hex }) => {
        const { q, r } = hex as { readonly q: number; readonly r: number };
        return keys.includes(`${q},${r}`);
      });
    const cities = known(world.cities).map((city) => ({
      ...city,
      buildings: [],
      site: null,
      recruited: false,
    }));
    const [outposts, guards, finds] = [world.outposts, world.guards, world.finds].map(known);
    return { cities, outposts, guards, finds };
  };
  const remembered = Object.fromEntries(
    Object.entries(explored).map(([faction, keys]) => [faction, memoryOf(keys)]),
  );
  const clash = world.clash as Json | null;
  const guard = clash && (world.guards as Json[]).find(({ id }) => id === clash.guard);
  const fought = guard ? { hero: clash.hero, hex: guard.hex, militia: [] } : null;
  return { ...state, difficulty, world: { ...world, remembered, clash: fought, exile: {}, winner: null } };
}

/** 3 → 4: some guards keep up with whoever attacks them, and factions can make treaties. */
function withTreaties(state: Json): Json {
  const world = state.world as Json | null;
  if (!world) return state;
  const guards = (list: unknown) => (list as Json[]).map((guard) => ({ ...guard, match: 0 }));
  const remembered = Object.fromEntries(
    Object.entries(world.remembered as { readonly [faction: string]: Json }).map(([faction, memory]) => [
      faction,
      { ...memory, guards: guards(memory.guards) },
    ]),
  );
  return {
    ...state,
    world: { ...world, guards: guards(world.guards), remembered, treaties: [], offers: [], broken: [] },
  };
}

/** 4 → 5: factions pay tribute, and can win by a ritual. */
function withGifts(state: Json): Json {
  const world = state.world as Json | null;
  return world ? { ...state, world: { ...world, gifts: [], ritual: {} } } : state;
}

/** 5 → 6: a map can be drawn for one game. */
function withDrawnMap(state: Json): Json {
  const world = state.world as Json | null;
  return world ? { ...state, world: { ...world, drawn: null } } : state;
}

/** 6 → 7: a side can keep the other out of single hexes of a battle for a while. */
function withBarriers(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, barriers: {} } } : state;
}

/** 7 → 8: things stand on the board of a battle. */
function withObstacles(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, obstacles: {} } } : state;
}

/** 8 → 9: blasts can leave the ground of a battle on fire. */
function withFires(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, fires: {} } } : state;
}

/** 9 → 10: squads can set traps in a battle. */
function withTraps(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, traps: {} } } : state;
}

/** 10 → 11: a battle can be about a circle in the middle, and its board can get dangerous from the edge. */
function withGoal(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, goal: null, closing: null } } : state;
}

/** 11 → 12: there are chests to open in a battle, orders to give, and enemies can come wave by wave. */
function withSpoils(state: Json): Json {
  const battle = state.battle as Json | null;
  if (!battle) return state;
  const both = <Value>(value: Value) => ({ attacker: value, defender: value });
  return { ...state, battle: { ...battle, spoils: both({}), orders: both(0), waves: null } };
}

/** 12 → 13: a battle knows which order each side has brought, there are boons between two waves, and there can be a last round. */
function withCalls(state: Json): Json {
  const battle = state.battle as Json | null;
  if (!battle) return state;
  const waves = battle.waves ? { ...(battle.waves as Json), boons: [], offer: [] } : null;
  return {
    ...state,
    battle: { ...battle, calls: { attacker: null, defender: null }, waves, deadline: null },
  };
}

/** 13 → 14: stones can fall on the board of a battle, and the fall of a captain can decide it. */
function withStrikes(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, strikes: null, captains: null } } : state;
}

/** 14 → 15: ground can change by itself. */
function withRhythm(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, rhythm: null } } : state;
}

/** 15 → 16: the wind blows, and some squads come later. */
function withWind(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, wind: null, reserves: null } } : state;
}

/** 16 → 17: mist can lie over a battle. */
function withMist(state: Json): Json {
  const battle = state.battle as Json | null;
  return battle ? { ...state, battle: { ...battle, mist: null } } : state;
}

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
