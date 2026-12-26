// Boards and units: test/fixtures/battle.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { reachOf, strikePower, strikeRange } from "../../../src/core/battle/reach.ts";
import type { BattleState, Squad } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import { at, battleOf, raised, rules } from "../../fixtures/battle.ts";

function reach(
  unit: string,
  change: Partial<Squad> = {},
  battleChange: Partial<BattleState> = { active: "a1" },
) {
  const { battle } = battleOf([at("welder", 0, 0)], [at(unit, 4, 4)], { d1: change });
  assert.ok(battle);
  const squad = battle.squads.find(({ id }) => id === "d1");
  assert.ok(squad);
  const { moves, strikes } = reachOf(rules, { ...battle, ...battleChange }, squad);
  const has = (list: typeof moves) => (column: number, row: number) =>
    list.some((hex) => hexKey(hex) === hexKey(fromOffset(column, row)));
  return { moves, goes: has(moves), strikes: has(strikes) };
}

test("reach of an enemy that is not on turn: its moves, and its range from each of them", () => {
  const { goes, strikes } = reach("slinger");
  assert.ok(goes(3, 4) && !goes(4, 4) && !goes(0, 4));
  assert.ok(strikes(4, 4) && strikes(1, 4) && !strikes(0, 0));
});

test("from high ground its range is one hex longer", () => {
  const { battle } = raised(battleOf([at("welder", 0, 0)], [at("slinger", 4, 2)]), 4, 2, 1);
  const squad = battle?.squads.find(({ id }) => id === "d1");
  assert.ok(battle && squad);
  const { strikes } = reachOf(rules, { ...battle, active: "d1", moved: true }, squad);
  const keys = strikes.map(hexKey);
  assert.ok(keys.includes(hexKey(fromOffset(0, 2))));
});

test("a squad that has moved this turn strikes only from where it stands", () => {
  const { moves, strikes } = reach("welder", {}, { active: "d1", moved: true });
  assert.equal(moves.length, 0);
  assert.ok(strikes(3, 4) && !strikes(4, 4) && !strikes(2, 4));
});

test("a blast counts with its radius, but not while it is still reloading", () => {
  assert.equal(strikeRange(rules, "launcher"), 5);
  assert.equal(strikeRange(rules, "welder"), 1);
  // Its blast is stronger than its attack
  assert.equal(strikePower(rules, "launcher"), 8);
  assert.equal(strikePower(rules, "welder"), 9);
  const still = { active: "d1", moved: true };
  assert.ok(reach("launcher", {}, still).strikes(0, 4));
  assert.ok(!reach("launcher", { reload: [1] }, still).strikes(0, 4));
  assert.ok(reach("launcher", { reload: [1] }).strikes(0, 4));
  assert.ok(!reach("launcher", { reload: [2] }).strikes(0, 4));
});
