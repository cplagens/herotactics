// Small battles on the hangar of `mini` (winch, medic, chemist and launcher with the abilities: see its story.ts):
//   row 0   d d r d d     welder:  health 20, attack 9, armour 3, speed 3, initiative 8,  range 1
//   row 1    d # r # d    slinger: health 12, attack 7, armour 1, speed 2, initiative 10, range 3
//   row 2   d d d d d     r costs 2 (slinger: 1) and gives 25 % cover, # is impassable
//   row 3    d # r # d
//   row 4   d d r d d       height 1 at column 2 of rows 1–3, otherwise 0
import assert from "node:assert/strict";
import { apply } from "../../src/core/apply.ts";
import { type BattleState, type Placement, type Squad, startBattle } from "../../src/core/battle/state.ts";
import { type BattleEvent, battleEvents, type Command, type RuleError } from "../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import { type FieldMap, readMap } from "../../src/core/map.ts";
import { seedRng } from "../../src/core/rng.ts";
import type { Rules } from "../../src/core/rules.ts";
import type { GameState } from "../../src/core/state.ts";
import mini from "./stories/mini/story.ts";

export const rules = mini;
export const board = new Map(mini.maps.flatMap((map) => [...readMap(map)]));

/** Where a battle takes place and between whom. */
export type Ground = {
  readonly rules: Rules;
  readonly board: FieldMap;
  readonly attacker: string;
  readonly defender: string;
};
const hangar: Ground = { rules, board, attacker: "amber", defender: "violet" };

/** `at("welder", 0, 2)`: unit, column, row. The id is added by `battleOf`. */
export const at = (unit: string, column: number, row: number) => ({ unit, hex: fromOffset(column, row) });
type Unplaced = ReturnType<typeof at>;

/** Attackers get the ids a1, a2, …, defenders d1, d2, … `change` overwrites values of single squads. */
export function battleOf(
  attackers: readonly Unplaced[],
  defenders: readonly Unplaced[],
  change: Readonly<Record<string, Partial<Squad>>> = {},
  ground: Ground = hangar,
): GameState {
  const name =
    (prefix: string) =>
    (squad: Unplaced, index: number): Placement => ({
      id: `${prefix}${index + 1}`,
      ...squad,
    });
  const battle = startBattle(ground.rules, {
    board: ground.board,
    sides: {
      attacker: { faction: ground.attacker, squads: attackers.map(name("a")) },
      defender: { faction: ground.defender, squads: defenders.map(name("d")) },
    },
  });
  const squads = battle.squads.map((squad) => ({ ...squad, ...change[squad.id] }));
  return freeze({
    story: ground.rules.id,
    controllers: { [ground.attacker]: "human", [ground.defender]: "ai" },
    difficulty: { battle: "hardest", world: "normal" },
    random: seedRng(1, "game"),
    world: null,
    // Without luck, so that tests can name exact values
    battle: { ...battle, squads, luck: 0 },
  });
}

/** The same battle with a hex raised to `height`. */
export function raised(state: GameState, column: number, row: number, height: number): GameState {
  assert.ok(state.battle);
  const hex = fromOffset(column, row);
  const field = state.battle.board[hexKey(hex)];
  assert.ok(field);
  const changed = { ...state.battle.board, [hexKey(hex)]: { ...field, height } };
  return { ...state, battle: { ...state.battle, board: changed } };
}

/** The same battle after squads have only passed their turn on: nobody defends. */
export function undefended(state: GameState): GameState {
  assert.ok(state.battle);
  const squads = state.battle.squads.map((squad) => ({ ...squad, defending: false }));
  return freeze({ ...state, battle: { ...state.battle, squads } });
}

/** Runs the commands, all of which must be legal. Every state is frozen, so `apply` cannot change its input. */
export function play(
  start: GameState,
  ...commands: readonly Command[]
): { state: GameState; battle: BattleState; events: readonly BattleEvent[] } {
  let state = start;
  const events: BattleEvent[] = [];
  for (const command of commands) {
    const result = apply(rules, state, command);
    assert.ok(result.ok, `${JSON.stringify(command)}: ${result.ok || result.reason}`);
    state = freeze(result.state);
    events.push(...battleEvents(result.events));
  }
  assert.ok(state.battle);
  return { state, battle: state.battle, events };
}

export function refusal(state: GameState, command: Command): RuleError | null {
  const result = apply(rules, state, command);
  return result.ok ? null : result.reason;
}

function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}
