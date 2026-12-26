// Obstacles that hurt whoever is shoved against them (GAME_DESIGN §6). Of `mini`: stakes take 5, a slab only stops. The winch
// pulls and pushes 2 hexes far, and everything happens in one row of deck.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findSquad } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, type Ground, play, refusal, rules } from "../../fixtures/battle.ts";

const lane: Ground = {
  ...{ rules, attacker: "amber", defender: "violet" },
  board: new Map(
    [0, 1, 2, 3, 4, 5, 6].map((column) => {
      const hex = fromOffset(column, 0);
      return [hexKey(hex), { hex, terrain: "deck", height: 0 }];
    }),
  ),
};
const push = (column: number) =>
  ({ type: "useAbility", squad: "a1", ability: 1, target: fromOffset(column, 0) }) as const;

/** The winch at 0, an enemy at 1, and something in the way. */
function facing(obstacle: string, column: number, change = {}): GameState {
  const start = battleOf([at("winch", 0, 0)], [at("welder", 1, 0), at("welder", 6, 0)], change, lane);
  assert.ok(start.battle);
  const obstacles = { [hexKey(fromOffset(column, 0))]: obstacle };
  return { ...start, battle: { ...start.battle, obstacles } };
}

test("whoever is shoved against it is hurt, whatever the armour", () => {
  const { battle, events } = play(facing("stakes", 3), push(1));
  assert.deepEqual(events.slice(0, 2), [
    {
      ...{ type: "squadShoved", squad: "a1", target: "d1" },
      path: [fromOffset(1, 0), fromOffset(2, 0)],
    },
    {
      ...{ type: "squadCrashed", squad: "d1", by: null, obstacle: "stakes", hex: fromOffset(3, 0) },
      ...{ damage: 5, absorbed: 0, health: 15 },
    },
  ]);
  assert.deepEqual(findSquad(battle, "d1")?.hex, fromOffset(2, 0));
});

test("it also works on somebody who stands right beside it and cannot move", () => {
  const { battle, events } = play(facing("stakes", 2), push(1));
  assert.equal(events[0]?.type === "squadCrashed" && events[0].by, "a1");
  assert.equal(findSquad(battle, "d1")?.health, 15);
  // Against anything else there is no point in it
  assert.equal(refusal(facing("slab", 2), push(1)), "noEffect");
});

test("a shove that ends before it does nothing", () => {
  const { battle } = play(facing("stakes", 4), push(1));
  assert.equal(findSquad(battle, "d1")?.health, 20);
});

test("a shield takes the blow, and it can rout", () => {
  const shielded = play(facing("stakes", 3, { d1: { shield: 4 } }), push(1));
  assert.equal(findSquad(shielded.battle, "d1")?.health, 19);
  const { battle, events } = play(facing("stakes", 3, { d1: { health: 5 } }), push(1));
  assert.equal(findSquad(battle, "d1")?.health, 0);
  assert.ok(events.some((event) => event.type === "squadRouted" && event.squad === "d1"));
});
