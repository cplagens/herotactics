// Stones that fall from the sky (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawBoard, turned } from "../../../src/core/battle/board.ts";
import { type BattleState, findSquad, type Strikes } from "../../../src/core/battle/state.ts";
import { strikesAt } from "../../../src/core/battle/strikes.ts";
import type { BattleEvent } from "../../../src/core/commands.ts";
import { fromOffset, hexFrom, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import type { BoardDef } from "../../../src/story/types.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const under = (state: GameState, plan: Strikes["plan"], change: Partial<BattleState> = {}): GameState => {
  assert.ok(state.battle);
  return { ...state, battle: { ...state.battle, strikes: { harm: 5, to: "rubble", plan }, ...change } };
};
/** Everybody ends the turn until a round is over. */
function round(state: GameState): { state: GameState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let now = state;
  while (now.battle?.round === state.battle?.round && !now.battle?.winner) {
    const next = play(now, { type: "endTurn", squad: now.battle?.active ?? "" });
    now = next.state;
    events.push(...next.events);
  }
  return { state: now, events };
}
const start = () => battleOf([at("welder", 0, 0)], [at("slinger", 4, 4)]);

test("a stone hurts whoever stands below it when the round ends, and changes the ground", () => {
  const { state, events } = round(under(start(), [[key(0, 0), key(1, 0)]]));
  assert.ok(state.battle);
  assert.equal(findSquad(state.battle, "a1")?.health, 15);
  assert.equal(findSquad(state.battle, "d1")?.health, 12);
  assert.equal(state.battle.board[key(1, 0)]?.terrain, "rubble");
  const types = events.map(({ type }) => type);
  assert.deepEqual(types.slice(types.indexOf("roundStarted")), [
    ...["roundStarted", "stonesFell", "squadHarmed", "turnStarted"],
  ]);
  // Only once
  assert.equal(round(state).events.filter(({ type }) => type === "stonesFell").length, 0);
});

test("it can decide a battle, and spares whatever stands on the ground", () => {
  const weak = battleOf([at("welder", 0, 0)], [at("slinger", 4, 4)], { d1: { health: 3 } });
  assert.equal(round(under(weak, [[key(4, 4)]])).state.battle?.winner, "attacker");
  const obstacles = { [key(1, 0)]: "drum" };
  const { battle } = round(under(start(), [[key(1, 0)]], { obstacles })).state;
  assert.equal(battle?.obstacles[key(1, 0)], "drum");
  assert.equal(battle?.board[key(1, 0)]?.terrain, start().battle?.board[key(1, 0)]?.terrain);
});

test("nobody sees further than to the end of the round", () => {
  const state = under(start(), [[], [key(2, 2)], [key(0, 0)]], { round: 2 });
  assert.deepEqual(viewFor(rules, state, "amber").battle?.strikes?.plan, [[], [key(2, 2)]]);
});

test("the plan is drawn with the board: the same from both edges, and not on what lies there", () => {
  const def: BoardDef = {
    ...{ id: "field", columns: 12, rows: 8, ground: "deck" },
    features: [{ obstacle: "slab", count: [2, 2], columns: [3, 5] }],
    strikes: { from: 2, until: 5, count: [2, 3], size: [1, 3], harm: 5, to: "rubble" },
  };
  for (let seed = 0; seed < 10; seed++) {
    const { strikes, obstacles, board } = drawBoard(rules, def, seed);
    assert.ok(strikes);
    assert.equal(strikes.plan.length, 5);
    assert.deepEqual(strikes.plan[0], []);
    for (const keys of strikes.plan.slice(1)) {
      assert.ok(keys.length >= 2);
      for (const one of keys) {
        assert.ok(board.has(one) && !obstacles[one]);
        assert.ok(keys.includes(hexKey(turned(def, hexFrom(one)))));
      }
    }
    const { strikes: _, ...plain } = def;
    assert.deepEqual(drawBoard(rules, plain, seed).board, board);
  }
  assert.deepEqual(strikesAt({ strikes: null, board: {}, obstacles: {} }, 1), []);
});
