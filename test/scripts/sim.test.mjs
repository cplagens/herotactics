import assert from "node:assert/strict";
import { test } from "node:test";
import { playSim, simBattle, simText } from "../../scripts/lib/sim.mjs";
import { rules } from "../fixtures/battle.ts";

const options = { seed: 1, squads: 2, budget: 1 };
const armies = ({ sides, squads }) =>
  Object.fromEntries(
    ["attacker", "defender"].map((side) => [
      sides[side],
      squads.filter((squad) => squad.side === side).map(({ unit }) => unit),
    ]),
  );

test("two battles in a row: same armies, sides swapped; the next two are different ones", () => {
  const [first, second, third] = [0, 1, 2].map((index) => simBattle(rules, { ...options, index }));
  assert.deepEqual(first.sides, { attacker: "amber", defender: "violet" });
  assert.deepEqual(second.sides, { attacker: "violet", defender: "amber" });
  assert.deepEqual(armies(first), armies(second));
  assert.notDeepEqual([armies(third), third.squads], [armies(first), first.squads]);
});

test("the same battle always gives the same result, and the text sums them up", () => {
  const results = [0, 1].map((index) => playSim(rules, { ...options, index }));
  assert.deepEqual(playSim(rules, { ...options, index: 1 }), results[1]);
  const text = simText(rules, results);
  assert.match(text, /^2 battles\nwins {4}amber \d+ %, violet \d+ %, undecided \d+ %/);
});
