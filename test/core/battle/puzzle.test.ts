// Puzzles: one round, no luck, and enemies who only strike back (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../../../src/core/apply.ts";
import { battleGame } from "../../../src/core/battle/fromStory.ts";
import type { Command } from "../../../src/core/commands.ts";
import type { GameState } from "../../../src/core/state.ts";
import { localSession } from "../../../src/session/local.ts";
import type { BattleDef } from "../../../src/story/types.ts";
import { rules } from "../../fixtures/battle.ts";

/** Two against two on the hangar. A welder does 6 to a welder, a slinger 4. */
const puzzle = (first: number, second: number): BattleDef => ({
  ...{ id: "riddle", map: "hangar", puzzle: true },
  attacker: {
    faction: "amber",
    squads: [
      { unit: "slinger", column: 0, row: 2 },
      { unit: "welder", column: 1, row: 2 },
    ],
  },
  defender: {
    faction: "violet",
    squads: [
      { unit: "welder", column: 3, row: 2, health: first },
      { unit: "welder", column: 4, row: 4, health: second },
    ],
  },
});
const start = (def: BattleDef): GameState =>
  battleGame(rules, def, {
    controllers: { amber: "human", violet: "ai" },
    difficulty: "normal",
    seed: 1,
  });
function play(state: GameState, ...commands: Command[]): GameState {
  return commands.reduce((before, command) => {
    const result = apply(rules, before, command);
    assert.ok(result.ok, result.ok ? "" : result.reason);
    return result.state;
  }, state);
}

test("the enemies have no turn, nothing is left to luck, and after the round it is lost", () => {
  const state = start(puzzle(4, 4));
  assert.ok(state.battle);
  assert.deepEqual([state.battle.luck, state.battle.deadline, state.battle.active], [0, 1, "a1"]);
  const { battle } = play(state, { type: "endTurn", squad: "a1" }, { type: "endTurn", squad: "a2" });
  assert.equal(battle?.winner, "defender");
});

test("squads can be hurt from the beginning", () => {
  assert.deepEqual(
    start(puzzle(4, 5)).battle?.squads.map(({ health }) => health),
    [12, 20, 4, 5],
  );
});

test("everything can be taken back, up to the beginning", async () => {
  const state = start(puzzle(4, 6));
  const session = localSession({
    ...{ rules, state },
    ai: () => Promise.reject(new Error("The enemies have no turn")),
    onError: (error) => assert.fail(String(error)),
  });
  session.start();
  const [strike] = session.view().legal.filter(({ type }) => type === "attack");
  assert.ok(strike);
  await session.send(strike);
  const [move] = session.view().legal.filter(({ type }) => type === "moveSquad");
  assert.ok(move);
  await session.send(move);
  while (session.view().canUndo) await session.undo();
  assert.deepEqual(session.view().state.battle, state.battle);
  assert.equal(await session.undo(), false);
  session.close();
});
