// Squads that come later (GAME_DESIGN §6), on the hangar of `mini`: 5 × 5 hexes, so its doors are 2,0 and 2,4.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawBoard } from "../../../src/core/battle/board.ts";
import { callReserves, everybody, landingsOf, ridersOf } from "../../../src/core/battle/reserves.ts";
import { type BattleState, startBattle } from "../../../src/core/battle/state.ts";
import type { BattleEvent } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import type { BoardDef } from "../../../src/story/types.ts";
import { at, battleOf, board, play, rules } from "../../fixtures/battle.ts";

const reserves = { from: 3, part: 2 };
type Own = ReturnType<typeof at>;

/** One of each two is still on the way. */
function held(attackers: readonly Own[], defenders: readonly Own[]): BattleState {
  const named = (prefix: string) => (one: Own, index: number) => ({ id: `${prefix}${index + 1}`, ...one });
  const battle = startBattle(rules, {
    ...{ board, reserves },
    sides: {
      attacker: { faction: "amber", squads: attackers.map(named("a")) },
      defender: { faction: "violet", squads: defenders.map(named("d")) },
    },
  });
  return { ...battle, luck: 0 };
}
const game = (battle: BattleState): GameState => ({
  ...battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]),
  battle,
});
const start = () =>
  held([at("slinger", 0, 0), at("welder", 0, 2)], [at("welder", 4, 4), at("slinger", 4, 2)]);
const ids = (squads: readonly { readonly id: string }[]) => squads.map(({ id }) => id).sort();

test("the fastest are not there at first, and count all the same", () => {
  const battle = start();
  assert.deepEqual(ids(battle.squads), ["a1", "d2"]);
  assert.deepEqual(ids(battle.reserves?.squads ?? []), ["a2", "d1"]);
  assert.deepEqual(ids(everybody(battle)), ["a1", "a2", "d1", "d2"]);
  // Among equals the last one, and nobody if there are too few
  const { squads } = held([at("welder", 0, 0), at("welder", 0, 2)], [at("welder", 4, 4)]);
  assert.deepEqual(ids(squads), ["a1", "d1"]);
  assert.equal(ridersOf(rules, squads, reserves).size, 0);
});

test("they come when their round begins, each side at its door, and can act at once", () => {
  let state = game(start());
  const events: BattleEvent[] = [];
  while (state.battle?.round !== 3) {
    const next = play(state, { type: "endTurn", squad: state.battle?.active ?? "" });
    events.push(...next.events);
    state = next.state;
  }
  const came = events.filter((event) => event.type === "reservesCame");
  assert.deepEqual(
    came.map(({ side, squads }) => [side, ids(squads)]),
    [
      ["attacker", ["a2"]],
      ["defender", ["d1"]],
    ],
  );
  const { battle } = state;
  assert.equal(battle.reserves, null);
  assert.deepEqual(battle.squads.find(({ id }) => id === "a2")?.hex, fromOffset(2, 0));
  assert.deepEqual(battle.squads.find(({ id }) => id === "d1")?.hex, fromOffset(2, 4));
  assert.ok(battle.squads.every(({ acted }) => !acted));
});

test("whoever stands in the door only sends them a hex further", () => {
  const battle = start();
  const squads = battle.squads.map((one) => (one.id === "d2" ? { ...one, hex: fromOffset(2, 0) } : one));
  const [first] = landingsOf(rules, { ...battle, squads });
  assert.ok(first);
  assert.notDeepEqual(first.hex, fromOffset(2, 0));
  assert.equal(first.hex.r <= 1, true);
});

test("a side that has nobody left calls its own at once, and only then it can lose", () => {
  const battle = start();
  const squads = battle.squads.map((one) => (one.id === "d2" ? { ...one, health: 0 } : one));
  const { battle: after, events } = callReserves(rules, { ...battle, squads }, false);
  assert.deepEqual(
    events.map((event) => event.type === "reservesCame" && event.side),
    ["defender"],
  );
  assert.deepEqual(ids(after.reserves?.squads ?? []), ["a2"]);
  // In a battle: the last one here falls, and it goes on
  const near = held([at("slinger", 0, 0), at("welder", 0, 2)], [at("welder", 4, 4), at("slinger", 2, 0)]);
  const weak = near.squads.map((one) => ({ ...one, health: one.id === "d2" ? 1 : one.health }));
  const hit = play(game({ ...near, squads: weak, active: "a1" }), {
    type: "attack",
    squad: "a1",
    target: "d2",
  });
  assert.equal(hit.battle.winner, null);
  assert.ok(hit.events.some(({ type }) => type === "reservesCame"));
});

test("a place says when they come", () => {
  const def: BoardDef = { id: "field", columns: 12, rows: 8, ground: "deck", features: [], reserves };
  assert.deepEqual(drawBoard(rules, def, 1).reserves, reserves);
});
