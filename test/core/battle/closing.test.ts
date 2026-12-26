// The board gets dangerous from its edge (GAME_DESIGN §6). Of `mini`: wires cost 4 health for whoever ends a turn there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ringAt } from "../../../src/core/battle/closing.ts";
import { type BattleState, findSquad } from "../../../src/core/battle/state.ts";
import { fromOffset, type Hex, hexKey, toOffset } from "../../../src/core/hex.ts";
import type { Field } from "../../../src/core/map.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, type Ground, play, rules } from "../../fixtures/battle.ts";

const [COLUMNS, ROWS] = [9, 8];
const fields = Array.from({ length: COLUMNS * ROWS }, (_, index): Field => {
  const hex = fromOffset(index % COLUMNS, Math.floor(index / COLUMNS));
  // One hex of the edge is closed anyway
  return { hex, terrain: index === 4 ? "bulkhead" : "deck", height: 0 };
});
const ground: Ground = {
  ...{ rules, attacker: "amber", defender: "violet" },
  board: new Map(fields.map((field) => [hexKey(field.hex), field])),
};
const end = (squad: string) => ({ type: "endTurn", squad }) as const;

/** The attacker in a corner, the defender in the middle. */
function closing(from: number): GameState & { battle: BattleState } {
  const state = battleOf([at("welder", 0, 0)], [at("welder", 5, 4)], {}, ground);
  assert.ok(state.battle);
  return { ...state, battle: { ...state.battle, closing: { from, to: "wires" } } };
}
const depth = (hex: Hex) => {
  const { column, row } = toOffset(hex);
  return Math.min(column, row, COLUMNS - 1 - column, ROWS - 1 - row);
};

test("ring by ring from its round on, up to the middle", () => {
  const { battle } = closing(3);
  assert.deepEqual(ringAt(rules, battle, 2), []);
  assert.equal(ringAt(rules, battle, 3).length, 2 * COLUMNS + 2 * ROWS - 4 - 1);
  assert.ok(ringAt(rules, battle, 3).every((hex) => depth(hex) === 0));
  assert.ok(ringAt(rules, battle, 4).every((hex) => depth(hex) === 1));
  assert.ok(ringAt(rules, battle, 6).length > 0);
  assert.deepEqual(ringAt(rules, battle, 7), []);
  assert.deepEqual(ringAt(rules, { ...battle, closing: null }, 3), []);
});

test("it changes when the round begins and hurts only whoever stays", () => {
  const { state, battle, events } = play(closing(2), end("a1"), end("d1"));
  assert.deepEqual(events.map(({ type }) => type).slice(-3), ["roundStarted", "ringClosed", "turnStarted"]);
  assert.equal(battle.board[hexKey(fromOffset(0, 0))]?.terrain, "wires");
  assert.equal(battle.board[hexKey(fromOffset(4, 0))]?.terrain, "bulkhead");
  assert.equal(findSquad(battle, "a1")?.health, 20);
  assert.equal(findSquad(play(state, end("a1")).battle, "a1")?.health, 16);
  const leaves = play(state, { type: "moveSquad", squad: "a1", to: fromOffset(2, 1) }, end("a1"));
  // The next ring closes in round 3
  assert.equal(findSquad(leaves.battle, "a1")?.health, 20);
});

test("the picture follows the events", () => {
  const start = closing(2);
  const { battle, events } = play(start, end("a1"), end("d1"));
  assert.deepEqual(events.reduce(afterEvent, start.battle).board, battle.board);
});
