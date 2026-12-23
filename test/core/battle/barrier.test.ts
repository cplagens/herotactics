// Barriers (GAME_DESIGN §6). The fencer of `mini`: range 2, one hex to each side, one more round, reloads for two turns.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDistances } from "../../../src/ai/battle/distances.ts";
import { legalCommands } from "../../../src/core/apply.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, refusal, rules } from "../../fixtures/battle.ts";

const bar = (column: number, row: number, squad = "a1"): Command => ({
  type: "useAbility",
  squad,
  ability: 0,
  target: fromOffset(column, row),
});
const end = (squad: string): Command => ({ type: "endTurn", squad });
const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const keysOf = (state: GameState) => Object.keys(state.battle?.barriers ?? {}).sort();

function movesOf(state: GameState, faction: string): string[] {
  return legalCommands(rules, state, faction).flatMap((command) =>
    command.type === "moveSquad" ? [hexKey(command.to)] : [],
  );
}

test("an arc around the user: the target and one hex to each side, only on the board", () => {
  const start = battleOf([at("fencer", 0, 2)], [at("welder", 4, 2)]);
  const { state, events } = play(start, bar(2, 2));
  assert.deepEqual(keysOf(state), [key(2, 2), key(1, 1), key(1, 3)].sort());
  assert.equal(events[0]?.type, "barrierRaised");
  assert.deepEqual(state.battle?.barriers[key(2, 2)], { side: "attacker", until: 2 });
  assert.equal(refusal(start, bar(3, 2)), "outOfRange");
  assert.equal(refusal(start, bar(0, 2)), "noTarget");
  assert.equal(refusal(start, bar(-1, 2)), "noTarget");
  // At the edge the arc is cut off
  assert.equal(keysOf(play(start, bar(0, 1)).state).length, 2);
});

test("not where an enemy stands, but where an own squad does", () => {
  const start = battleOf([at("fencer", 2, 2), at("welder", 2, 1)], [at("welder", 3, 2), at("welder", 4, 4)]);
  assert.equal(refusal(start, bar(3, 2)), "occupied");
  assert.deepEqual(keysOf(play(start, bar(2, 1)).state), [key(2, 1), key(1, 1)].sort());
});

test("enemies cannot enter, the own side can, also when shoved", () => {
  const start = battleOf([at("fencer", 1, 2), at("welder", 0, 2)], [at("welder", 3, 2), at("welder", 4, 4)]);
  const barred = play(start, bar(2, 2)).state;
  assert.ok(movesOf(start, "amber").includes(key(2, 2)));
  const turnOf = (active: string) => ({ ...barred, battle: barred.battle && { ...barred.battle, active } });
  const theirs = movesOf(turnOf("d1"), "violet");
  assert.ok(theirs.length > 0);
  assert.ok(!theirs.includes(key(2, 2)));
  assert.ok(movesOf(turnOf("a2"), "amber").includes(key(2, 2)));

  const barrier = { [key(2, 2)]: { side: "attacker", until: 9 } } as const;
  const shoved = battleOf([at("winch", 0, 2)], [at("welder", 3, 2)]);
  const pull: Command = { type: "useAbility", squad: "a1", ability: 0, target: fromOffset(3, 2) };
  assert.ok(shoved.battle);
  const own = { ...shoved, battle: { ...shoved.battle, barriers: barrier } };
  assert.equal(refusal(own, pull), "noEffect");
  const foreign = { [key(2, 2)]: { side: "defender", until: 9 } } as const;
  const other = play({ ...shoved, battle: { ...shoved.battle, barriers: foreign } }, pull);
  assert.deepEqual(findSquad(other.battle, "d1")?.hex, fromOffset(1, 2));
});

test("stands until the next round is over, and then all of it goes at once", () => {
  const start = battleOf([at("fencer", 0, 2)], [at("welder", 4, 4)]);
  const first = play(start, bar(2, 2), end("d1"));
  assert.equal(first.battle.round, 2);
  assert.equal(keysOf(first.state).length, 3);
  assert.equal(refusal(first.state, bar(2, 2)), "reloading");
  const second = play(first.state, end("a1"), end("d1"));
  assert.equal(second.battle.round, 3);
  assert.deepEqual(keysOf(second.state), []);
  const types = second.events.map(({ type }) => type);
  assert.equal(types.indexOf("barriersFell"), types.indexOf("roundStarted") + 1);
});

test("a later barrier replaces one of the enemy; the same once more has no effect", () => {
  const start = battleOf([at("fencer", 1, 2)], [at("fencer", 4, 2)]);
  const theirs = play(play(start, bar(3, 2)).state, bar(3, 2, "d1")).state;
  assert.equal(theirs.battle?.barriers[key(3, 2)]?.side, "defender");
  const ready = battleOf([at("fencer", 1, 2)], [at("welder", 4, 2)]);
  assert.ok(ready.battle);
  const hexes = Object.values(ready.battle.board).map(({ hex }) => hexKey(hex));
  const barriers = Object.fromEntries(hexes.map((hex) => [hex, { side: "attacker", until: 2 } as const]));
  assert.equal(refusal({ ...ready, battle: { ...ready.battle, barriers } }, bar(2, 2)), "noEffect");
});

test("the AI sees that barriers lengthen the way of enemies only", () => {
  const { battle } = battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]);
  assert.ok(battle);
  const distances = createDistances(rules, battle.board);
  const column = [0, 1, 2, 3, 4].map((row) => key(2, row));
  const barriers = Object.fromEntries(column.map((hex) => [hex, { side: "attacker", until: 9 } as const]));
  const barred = { ...battle, barriers };
  assert.equal(distances.wayOf(barred, "a1"), distances.wayOf(battle, "a1"));
  assert.ok(distances.wayOf(barred, "d1") > distances.wayOf(battle, "d1") + 20);
});
