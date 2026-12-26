// Burning ground (GAME_DESIGN §6). Of `mini`: the canister goes off with attack 8, radius 1, and leaves a fire that costs 3
// health until the end of the next round; wires cost 4.
import assert from "node:assert/strict";
import { test } from "node:test";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { type BattleState, findSquad } from "../../../src/core/battle/state.ts";
import type { BattleCommand, Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const end = (squad: string): Command => ({ type: "endTurn", squad });
const hit = (squad: string, column: number, row: number): BattleCommand => ({
  ...{ type: "hitObstacle", squad },
  target: fromOffset(column, row),
});
function having(start: GameState, change: Partial<BattleState>): GameState {
  assert.ok(start.battle);
  return { ...start, battle: { ...start.battle, ...change } };
}
const typesOf = (events: readonly { readonly type: string }[]) => events.map(({ type }) => type);

// The slinger shoots from afar, the welder stands beside the canister
const start = having(battleOf([at("slinger", 0, 2)], [at("welder", 4, 2)]), {
  obstacles: { [key(3, 2)]: "canister" },
});

test("a blast leaves the ground on fire, after everybody has been hit, except where nobody can stand", () => {
  const { battle, events } = play(start, hit("a1", 3, 2));
  assert.deepEqual(typesOf(events), ["obstacleBurst", "squadHit", "fireSpread", "turnStarted"]);
  // (3,2) and its six neighbours without the two bulkheads
  const burning = Object.keys(battle.fires).sort();
  const field = (name: string) => battle.board[name as keyof typeof battle.board];
  assert.ok(burning.includes(key(3, 2)) && burning.includes(key(4, 2)));
  assert.ok(burning.every((name) => field(name)?.terrain !== "bulkhead"));
  assert.deepEqual(battle.fires[key(4, 2)], { harm: 3, until: 2 });
});

test("whoever stays in it is hurt each turn, whoever leaves is not", () => {
  const lit = play(start, hit("a1", 3, 2)).state;
  const health = findSquad(lit.battle as BattleState, "d1")?.health ?? 0;
  const stays = play(lit, end("d1"));
  assert.deepEqual(stays.events[1], {
    ...{ type: "squadHarmed", squad: "d1", terrain: null },
    ...{ damage: 3, absorbed: 0, health: health - 3 },
  });
  const goes = play(lit, { type: "moveSquad", squad: "d1", to: fromOffset(4, 4) }, end("d1"));
  assert.equal(findSquad(goes.battle, "d1")?.health, health);
});

test("it goes out after its last round", () => {
  const lit = play(start, hit("a1", 3, 2), end("d1"));
  assert.equal(lit.battle.round, 2);
  assert.ok(Object.keys(lit.battle.fires).length > 0);
  const out = play(lit.state, end("a1"), end("d1"));
  assert.ok(typesOf(out.events).includes("firesOut"));
  assert.deepEqual([out.battle.round, out.battle.fires], [3, {}]);
});

test("fires do not add up, neither with each other nor with the ground: the stronger one counts", () => {
  const board = { ...(start.battle as BattleState).board };
  board[key(4, 2)] = { hex: fromOffset(4, 2), height: 0, terrain: "wires" };
  const fires = { [key(4, 2)]: { harm: 1, until: 9 }, [key(3, 2)]: { harm: 7, until: 1 } };
  const { battle, state } = play(having(start, { board, fires }), hit("a1", 3, 2));
  assert.deepEqual(battle.fires[key(4, 2)], { harm: 3, until: 9 });
  assert.deepEqual(battle.fires[key(3, 2)], { harm: 7, until: 2 });
  assert.partialDeepStrictEqual(play(state, end("d1")).events[1], { terrain: "wires", damage: 4 });
});

test("an obstacle that can go off does so as soon as it is kicked into fire", () => {
  const board = having(battleOf([at("welder", 0, 4)], [at("welder", 4, 0)]), {
    obstacles: { [key(1, 4)]: "drum" },
    fires: { [key(2, 4)]: { harm: 3, until: 5 } },
  });
  const { events } = play(board, hit("a1", 1, 4));
  assert.deepEqual(typesOf(events).slice(0, 2), ["obstacleRolled", "obstacleBurst"]);
  assert.partialDeepStrictEqual(events[1], { hex: fromOffset(2, 4) });
});

test("the forecast is sure of the fire, whatever luck does", () => {
  const foreseen = foresee(rules, having(start, { luck: 40 }), hit("a1", 3, 2));
  assert.ok(foreseen.ok);
  assert.ok(foreseen.events.find(({ event }) => event.type === "fireSpread")?.certain);
});

test("wood burns down as soon as fire reaches it, with all around it, and lights more wood", () => {
  // The canister burns up to 2,2; the pallet there lights the one on 1,2, which is out of its reach
  const near = having(battleOf([at("slinger", 2, 4)], [at("welder", 4, 0)]), {
    obstacles: {
      [key(3, 2)]: "canister",
      [key(2, 2)]: "pallet",
      [key(1, 2)]: "pallet",
      [key(0, 0)]: "pallet",
    },
  });
  const { battle, events } = play(near, hit("a1", 3, 2));
  const burnt = events.flatMap((event) =>
    event.type === "obstacleBroken" && event.burnt ? [event.hex] : [],
  );
  assert.deepEqual(burnt.map(hexKey), [key(2, 2), key(1, 2)]);
  assert.deepEqual(battle.obstacles, { [key(0, 0)]: "pallet" });
  // Weaker than the fire of the canister, which counts where both burn
  assert.deepEqual(battle.fires[key(0, 2)], { harm: 2, until: 2 });
  assert.equal(battle.fires[key(2, 2)]?.harm, 3);
  // The display knows only the events
  const shown = events.reduce(afterEvent, near.battle as BattleState);
  assert.deepEqual([shown.obstacles, shown.fires], [battle.obstacles, battle.fires]);
});
