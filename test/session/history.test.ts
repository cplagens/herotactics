import assert from "node:assert/strict";
import { test } from "node:test";
import type { Command } from "../../src/core/commands.ts";
import { fromOffset } from "../../src/core/hex.ts";
import type { GameState } from "../../src/core/state.ts";
import { createHistory } from "../../src/session/history.ts";
import { localSession } from "../../src/session/local.ts";
import { at, battleOf, rules } from "../fixtures/battle.ts";

function open(state: GameState) {
  const session = localSession({
    rules,
    state: { ...state, controllers: { amber: "human", violet: "human" } },
    ai: () => Promise.reject(new Error("no AI here")),
    onError: (error) => assert.fail(String(error)),
  });
  const history = createHistory(session.view());
  session.subscribe(history.add);
  session.start();
  return { session, history };
}
const move = (squad: string, column: number, row: number): Command => ({
  type: "moveSquad",
  squad,
  to: fromOffset(column, row),
});

test("a turn is everything from its begin to the next one, without moves taken back", async () => {
  const { session, history } = open(battleOf([at("slinger", 0, 2)], [at("welder", 4, 2)]));
  await session.send(move("a1", 0, 1));
  assert.equal(history.turns().length, 0);
  await session.undo();
  await session.send(move("a1", 1, 2));
  await session.send({ type: "attack", squad: "a1", target: "d1" });
  await session.send({ type: "endTurn", squad: "d1" });
  const [first, second] = history.turns();
  assert.deepEqual(
    first?.events.map(({ type }) => type),
    ["squadMoved", "squadHit"],
  );
  assert.partialDeepStrictEqual(first?.events[0], { path: [fromOffset(0, 2), fromOffset(1, 2)] });
  assert.deepEqual([first?.before.active, first?.after.active], ["a1", "d1"]);
  // The end of the round is not its doing
  assert.deepEqual(second?.events, [{ type: "squadDefended", squad: "d1" }]);
  assert.equal(second?.before, first?.after);
});

test("the last turn ends with the battle", async () => {
  const { session, history } = open(
    battleOf([at("slinger", 1, 2)], [at("welder", 4, 2)], { d1: { health: 1 } }),
  );
  await session.send({ type: "attack", squad: "a1", target: "d1" });
  assert.equal(history.turns().length, 1);
  assert.equal(history.turns()[0]?.after.winner, "attacker");
});
