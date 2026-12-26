// Gates (GAME_DESIGN §6). Of `mini`: two lifts belong together. The winch pushes 2 hexes far, and everything happens in the
// first row, where all heights are 0.
import assert from "node:assert/strict";
import { test } from "node:test";
import { reachOf } from "../../../src/core/battle/reach.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const lifts = [fromOffset(2, 0), fromOffset(0, 4)] as const;
const go = (column: number) => ({ type: "moveSquad", squad: "a1", to: fromOffset(column, 0) }) as const;
const push = { type: "useAbility", squad: "a1", ability: 1, target: fromOffset(1, 0) } as const;

/** Lifts at 2,0 and 0,4. */
function lifted(state: GameState, more: Partial<NonNullable<GameState["battle"]>> = {}): GameState {
  assert.ok(state.battle);
  const board = { ...state.battle.board };
  for (const hex of [fromOffset(0, 0), fromOffset(1, 0), fromOffset(3, 0), ...lifts])
    board[hexKey(hex)] = { hex, terrain: lifts.includes(hex as never) ? "lift" : "deck", height: 0 };
  return { ...state, battle: { ...state.battle, board, ...more } };
}
const placeOf = (state: GameState, id: string) => state.battle && findSquad(state.battle, id)?.hex;

test("whoever stops on a gate comes out of the other one, and can still act there", () => {
  const start = lifted(battleOf([at("welder", 0, 0)], [at("welder", 4, 4), at("welder", 1, 4)]));
  const { state, events } = play(start, go(2));
  assert.deepEqual(placeOf(state, "a1"), lifts[1]);
  assert.deepEqual(events[1], { type: "squadPassed", squad: "a1", from: lifts[0], to: lifts[1] });
  const hit = play(state, { type: "attack", squad: "a1", target: "d2" });
  assert.equal(hit.events[0]?.type, "squadHit");
});

test("passing over a gate does nothing", () => {
  const { state } = play(lifted(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)])), go(3));
  assert.deepEqual(placeOf(state, "a1"), fromOffset(3, 0));
});

test("a gate is shut while somebody or something is at the other end", () => {
  const held = lifted(battleOf([at("welder", 0, 0)], [at("welder", 0, 4)]));
  assert.deepEqual(placeOf(play(held, go(2)).state, "a1"), lifts[0]);
  const blocked = lifted(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), {
    obstacles: { [hexKey(lifts[1])]: "slab" },
  });
  assert.deepEqual(placeOf(play(blocked, go(2)).state, "a1"), lifts[0]);
});

test("whoever is shoved into a gate is gone, even if the shove would go further", () => {
  const start = lifted(battleOf([at("winch", 0, 0)], [at("welder", 1, 0), at("welder", 4, 4)]));
  const { state, events } = play(start, push);
  assert.deepEqual(placeOf(state, "d1"), lifts[1]);
  assert.deepEqual(events[0], {
    ...{ type: "squadShoved", squad: "a1", target: "d1" },
    path: [fromOffset(1, 0), lifts[0]],
  });
});

test("a trap at the other end still catches", () => {
  const start = lifted(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), {
    traps: { [hexKey(lifts[1])]: { side: "defender", harm: 5 } },
  });
  const { battle, events } = play(start, go(2));
  assert.deepEqual(
    events.map(({ type }) => type),
    ["squadMoved", "squadPassed", "trapSprung"],
  );
  assert.equal(findSquad(battle, "a1")?.health, 15);
});

test("what a squad can reach counts the way through the gate", () => {
  const { battle } = lifted(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]));
  assert.ok(battle?.squads[0]);
  const { strikes } = reachOf(rules, battle, battle.squads[0]);
  assert.ok(strikes.some((hex) => hexKey(hex) === hexKey(fromOffset(1, 4))));
});
