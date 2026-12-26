// Before the first turn the player says where the own squads stand.
import assert from "node:assert/strict";
import { test } from "node:test";
import { arrange, zoneOf } from "../../../src/core/battle/arrange.ts";
import { type BattleState, findSquad } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey, toOffset } from "../../../src/core/hex.ts";
import { at, battleOf, rules } from "../../fixtures/battle.ts";

const { battle } = battleOf([at("welder", 1, 2), at("slinger", 0, 2)], [at("welder", 3, 2)]);
const start: BattleState = battle ?? assert.fail();
const placeOf = (after: BattleState | null, id: string) =>
  toOffset(findSquad(after ?? assert.fail("not allowed"), id)?.hex ?? assert.fail());

test("the zone lies at the own edge and has no hex where nobody can stand", () => {
  // Five columns: two for each side, the middle belongs to nobody
  const own = zoneOf(rules, start, "attacker").map(toOffset);
  assert.deepEqual([...new Set(own.map(({ column }) => column))].sort(), [0, 1]);
  // Row 1 and 3 begin with something impassable at column 1
  assert.ok(!own.some(({ column, row }) => column === 1 && row === 1));
  const foe = zoneOf(rules, start, "defender").map(toOffset);
  assert.deepEqual([...new Set(foe.map(({ column }) => column))].sort(), [3, 4]);
});

test("a squad goes where there is room, and nothing else changes", () => {
  const after = arrange(rules, start, "a1", fromOffset(0, 0));
  assert.deepEqual(placeOf(after, "a1"), { column: 0, row: 0 });
  assert.deepEqual(placeOf(after, "a2"), { column: 0, row: 2 });
  assert.equal(after?.active, start.active);
  assert.equal(after?.round, 1);
});

test("two of one side change places", () => {
  const after = arrange(rules, start, "a1", fromOffset(0, 2));
  assert.deepEqual(placeOf(after, "a1"), { column: 0, row: 2 });
  assert.deepEqual(placeOf(after, "a2"), { column: 1, row: 2 });
});

test("not outside of the zone, not onto an enemy, an obstacle or impassable ground", () => {
  for (const [column, row] of [
    [2, 2],
    [3, 2],
    [1, 1],
    [1, 2],
  ] as const) {
    assert.equal(arrange(rules, start, "a1", fromOffset(column, row)), null, `${column}, ${row}`);
  }
  const drum = { ...start, obstacles: { [hexKey(fromOffset(0, 0))]: "drum" } };
  assert.equal(arrange(rules, drum, "a1", fromOffset(0, 0)), null);
  assert.equal(arrange(rules, start, "nobody", fromOffset(0, 0)), null);
});
