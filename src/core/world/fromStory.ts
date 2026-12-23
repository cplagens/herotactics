// A world as the story describes it, ready to be played.
import type { WorldStartDef } from "../../story/types.ts";
import { fromOffset, hexKey } from "../hex.ts";
import { seedRng } from "../rng.ts";
import { findRecipe, findWorld, heroDefOf, moveCostOf, type Rules, unitDef } from "../rules.ts";
import type { Controller, FactionId, GameState } from "../state.ts";
import { drawWorld } from "./draw.ts";
import { explore } from "./sight.ts";
import type { Hero, WorldState } from "./state.ts";
import { originalFields } from "./state.ts";

export type WorldOptions = {
  /** Who plays, and who decides for them. Other starts of the world stay empty. */
  readonly controllers: Readonly<Record<FactionId, Controller>>;
  readonly difficulty: GameState["difficulty"];
  /** Unsigned 32-bit integer. */
  readonly seed: number;
  /** The seed of the map, if it is drawn for the game. The same as `seed` if missing. */
  readonly map?: number;
};

/** Throws if the story does not fit together. */
export function worldGame(rules: Rules, id: string, options: WorldOptions): GameState {
  const { controllers, difficulty, seed } = options;
  const recipe = findRecipe(rules, id);
  const def = recipe ? drawWorld(rules, recipe, options.map ?? seed) : findWorld(rules, id);
  const { legend, rows, grounds } = def;
  const drawn = recipe ? { id, legend, rows, grounds, starts: def.starts } : null;
  const starts = def.starts.filter(({ faction }) => controllers[faction]);
  const [first] = starts;
  if (!first || starts.length < Object.keys(controllers).length) {
    throw new Error(`World ${id} has no start for ${Object.keys(controllers).join(", ")}`);
  }
  let next = 1;
  const newId = () => `s${next++}`;
  const newSquad = (unit: string) => ({
    id: newId(),
    unit,
    health: unitDef(rules, unit).health,
    experience: 0,
  });
  const heroes = starts.map((one) => startHero(rules, { id, drawn }, one, newId));
  const start: WorldState = {
    id,
    drawn,
    day: 1,
    factions: starts.map(({ faction }) => faction),
    turn: first.faction,
    heroes,
    cities: [...starts, ...def.cities.map((city) => ({ ...city, buildings: [] }))].map(
      ({ faction, column, row, slots, buildings }) => ({
        hex: fromOffset(column, row),
        faction,
        slots,
        buildings,
        site: null,
        recruited: false,
      }),
    ),
    outposts: def.outposts.map(({ outpost, column, row }) => ({
      outpost,
      hex: fromOffset(column, row),
      owner: null,
    })),
    guards: def.guards.map(({ faction, column, row, squads, reward = {}, match = 0 }) => ({
      id: newId(),
      faction,
      hex: fromOffset(column, row),
      squads: squads.map(newSquad),
      reward,
      match,
    })),
    finds: def.finds.map(({ find, column, row }) => ({
      id: newId(),
      hex: fromOffset(column, row),
      find,
      passing: false,
    })),
    away: [],
    exile: {},
    ritual: {},
    treaties: [],
    offers: [],
    broken: [],
    gifts: [],
    winner: null,
    clash: null,
    purses: Object.fromEntries(starts.map(({ faction }) => [faction, def.purse])),
    explored: {},
    remembered: {},
    nextId: next,
  };
  return {
    story: rules.id,
    controllers,
    difficulty,
    random: seedRng(seed, "game"),
    world: start.factions.reduce((world, faction) => explore(rules, world, faction), start),
    battle: null,
  };
}

function startHero(
  rules: Rules,
  map: Pick<WorldState, "id" | "drawn">,
  start: WorldStartDef,
  newId: () => string,
): Hero {
  const { health, march } = heroDefOf(rules, start.hero);
  const hex = fromOffset(start.column, start.row);
  const field = originalFields(rules, map).get(hexKey(hex));
  if (!field || moveCostOf(rules, start.hero, field.terrain) === null) {
    throw new Error(`${start.hero} cannot stand on ${start.column}, ${start.row}`);
  }
  return {
    id: newId(),
    unit: start.hero,
    faction: start.faction,
    hex,
    moves: march,
    health,
    experience: 0,
    skills: [],
    squads: start.squads.map((unit) => ({
      id: newId(),
      unit,
      health: unitDef(rules, unit).health,
      experience: 0,
    })),
  };
}
