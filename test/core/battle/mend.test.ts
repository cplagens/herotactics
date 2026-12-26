// Ground that heals (GAME_DESIGN §6). Of `mini`: a repair pad heals 6 once and then is deck. A welder has 20 health.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findSquad, type Squad } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play } from "../../fixtures/battle.ts";

const HERE = hexKey(fromOffset(1, 0));
const end = (squad: string) => ({ type: "endTurn", squad }) as const;
const go = { type: "moveSquad", squad: "a1", to: fromOffset(1, 0) } as const;

function padded(change: Partial<Squad>, column = 0): GameState {
  const state = battleOf([at("welder", column, 0)], [at("welder", 4, 4)], { a1: change });
  assert.ok(state.battle);
  const field = { hex: fromOffset(1, 0), terrain: "pad", height: 0 };
  return { ...state, battle: { ...state.battle, board: { ...state.battle.board, [HERE]: field } } };
}

test("whoever ends a turn there hurt is healed, and then it is used up", () => {
  const { state, battle, events } = play(padded({ health: 9 }), go, end("a1"));
  assert.deepEqual(events.slice(1), [
    { type: "squadHealed", squad: "a1", target: "a1", amount: 6, health: 15 },
    { type: "terrainChanged", squad: "a1", hex: fromOffset(1, 0), from: "pad", to: "deck" },
    { type: "turnStarted", squad: "d1" },
  ]);
  assert.equal(battle.board[HERE]?.terrain, "deck");
  assert.equal(findSquad(play(state, end("d1"), end("a1")).battle, "a1")?.health, 15);
});

test("up to full health, and it lasts as long as nobody needs it", () => {
  assert.equal(findSquad(play(padded({ health: 17 }), go, end("a1")).battle, "a1")?.health, 20);
  const { battle } = play(padded({}), go, end("a1"));
  assert.equal(battle.board[HERE]?.terrain, "pad");
});

test("neither waiting nor fire heals", () => {
  const waits = play(padded({ health: 9 }, 1), { type: "wait", squad: "a1" });
  assert.equal(findSquad(waits.battle, "a1")?.health, 9);
  const start = padded({ health: 9 });
  assert.ok(start.battle);
  const burning = { ...start, battle: { ...start.battle, fires: { [HERE]: { harm: 3, until: 5 } } } };
  const { battle } = play(burning, go, end("a1"));
  assert.equal(findSquad(battle, "a1")?.health, 6);
  assert.equal(battle.board[HERE]?.terrain, "pad");
});
