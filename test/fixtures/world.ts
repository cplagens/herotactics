// Games on the yard of `mini`, a map of 12 × 6 with a wall between amber (west) and violet (east).
//   foreman (amber, s1):  march 6, sight 3, starts at 1, 2     pilot (violet): march 8, sight 4, starts at 10, 2
import assert from "node:assert/strict";
import { apply } from "../../src/core/apply.ts";
import type { Command, GameEvent, RuleError } from "../../src/core/commands.ts";
import { fromOffset, type Hex } from "../../src/core/hex.ts";
import type { Rules } from "../../src/core/rules.ts";
import type { Controller, GameState } from "../../src/core/state.ts";
import { worldGame } from "../../src/core/world/fromStory.ts";
import { heroPath } from "../../src/core/world/move.ts";
import { explore } from "../../src/core/world/sight.ts";
import { findHero, type Hero, type WorldState } from "../../src/core/world/state.ts";
import mini from "./stories/mini/story.ts";

export const FOREMAN = "s1";

export function yard(
  controllers: Readonly<Record<string, Controller>> = { amber: "human" },
  rules: Rules = mini,
): GameState {
  return freeze(
    worldGame(rules, "yard", { controllers, difficulty: { battle: "normal", world: "normal" }, seed: 1 }),
  );
}

export function worldOf({ world }: GameState): WorldState {
  assert.ok(world);
  return world;
}
export function heroOf(state: GameState, id = FOREMAN): Hero {
  const hero = findHero(worldOf(state), id);
  assert.ok(hero);
  return hero;
}

/** The same game with other values for a hero. */
export function withHero(state: GameState, change: Partial<Hero>, id = FOREMAN): GameState {
  const world = worldOf(state);
  const heroes = world.heroes.map((hero) => (hero.id === id ? { ...hero, ...change } : hero));
  const moved = { ...world, heroes };
  return freeze({ ...state, world: explore(mini, moved, heroOf({ ...state, world: moved }, id).faction) });
}

/** To column and row, by the way the interface would take. */
export function go(state: GameState, column: number, row: number, id = FOREMAN): Command {
  const path = heroPath(mini, worldOf(state), heroOf(state, id), fromOffset(column, row));
  assert.ok(path, `no way to ${column}, ${row}`);
  return { type: "moveHero", hero: id, path: path.hexes };
}

export function act(state: GameState, command: Command): { state: GameState; events: readonly GameEvent[] } {
  const result = apply(mini, state, command);
  assert.ok(result.ok, `${JSON.stringify(command)}: ${result.ok || result.reason}`);
  return { state: freeze(result.state), events: result.events };
}

export function refused(state: GameState, command: Command): RuleError | null {
  const result = apply(mini, state, command);
  return result.ok ? null : result.reason;
}

export const hexes = (...places: readonly (readonly [number, number])[]): Hex[] =>
  places.map(([column, row]) => fromOffset(column, row));

function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}
