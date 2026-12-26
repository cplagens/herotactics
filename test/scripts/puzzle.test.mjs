import assert from "node:assert/strict";
import { test } from "node:test";
import { solve, startOf } from "../../scripts/lib/puzzle.mjs";
import { applyBattle } from "../../src/core/battle/apply.ts";
import rules from "../fixtures/stories/mini/story.ts";

const at = (unit, column, row, health) => ({ unit, column, row, ...(health && { health }) });
const puzzle = (first, second) => ({
  ...{ id: "riddle", map: "hangar", puzzle: true },
  attacker: { faction: "amber", squads: [at("slinger", 0, 2), at("welder", 1, 2)] },
  defender: { faction: "violet", squads: [at("welder", 3, 2, first), at("welder", 2, 0, second)] },
});

test("the solver finds a way that the rules accept", () => {
  const start = startOf(rules, puzzle(4, 4));
  const { lines, line } = solve(rules, start);
  assert.ok(lines > 0);
  const end = line.reduce((battle, command) => applyBattle(rules, battle, command).battle, start);
  assert.equal(end.winner, "attacker");
});

test("it says when there is none, and gives up after so many states", () => {
  assert.equal(solve(rules, startOf(rules, puzzle(20, 20))).lines, 0);
  assert.equal(solve(rules, startOf(rules, puzzle(20, 20)), { most: 3 }), null);
});
