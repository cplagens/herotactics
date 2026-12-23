import assert from "node:assert/strict";
import { test } from "node:test";
import { tryOut } from "../../src/ai/battle/tryOut.ts";
import { at, battleOf, rules } from "../fixtures/battle.ts";

const strong = battleOf([at("welder", 0, 1), at("welder", 0, 2), at("welder", 0, 3)], [at("slinger", 4, 2)]);

test("the stronger side wins its trials and keeps most of its health, the other one does not", () => {
  for (const nth of [0, 1]) {
    const [attacker, defender] = [
      tryOut(rules, strong, "attacker", nth),
      tryOut(rules, strong, "defender", nth),
    ];
    assert.deepEqual([attacker.won, defender.won], [true, false]);
    assert.ok(attacker.left > 50 && attacker.left <= 100);
  }
});

test("the same trial has the same end, and leaves the battle as it is", () => {
  const before = JSON.stringify(strong);
  assert.deepEqual(tryOut(rules, strong, "attacker", 3), tryOut(rules, strong, "attacker", 3));
  assert.equal(JSON.stringify(strong), before);
});
