import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import { merge, mergedForms, mergersOf } from "../../src/core/ladderMerge.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

// Two of the first rank become a launcher, which is what a welder rises to
const roster = findLadder(mini, "roster") as LadderDef;
const armies = { ...roster.armies, amber: ["slinger", "medic", "welder"] };
const steps = roster.steps.map((step) => ({ ...step, joins: [0, 1, 2] }));
const def = { ...roster, armies, steps, merge: { role: 2, from: 1, to: 2, cost: { credits: 9 } } };

const army = (units: readonly string[], more: Partial<LadderState> = {}): LadderState => ({
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 }),
  squads: units.map((unit, index) => ({ id: `a${index + 1}`, unit, experience: 5 })),
  ...more,
});
const ids = (state: LadderState, ladder: LadderDef = def) =>
  mergersOf(mini, ladder, state, 0).map(({ id }) => id);

test("two of different roles can merge, and nobody who has become one already", () => {
  assert.deepEqual(ids(army(["slinger", "medic", "slinger"])), ["a1", "a2", "a3"]);
  assert.deepEqual(ids(army(["slinger", "slinger"])), []);
  assert.deepEqual(ids(army(["slinger", "welder"])), []);
  assert.deepEqual(ids(army(["slinger", "launcher"])), []);
  assert.deepEqual(ids(army(["slinger", "medic"]), roster), [], "the story has to want it");
  assert.deepEqual(ids(army(["slinger", "medic"]), { ...def, merge: { ...def.merge, from: 2 } }), []);
  // Nobody recruits this role yet
  const later = { ...def, steps: steps.map((step) => ({ ...step, joins: [0, 1] })) };
  assert.deepEqual(ids(army(["slinger", "medic"]), later), []);
});

test("exactly two, and only of different roles", () => {
  const state = army(["slinger", "medic", "slinger"]);
  const forms = (...chosen: string[]) => mergedForms(mini, def, state, 0, chosen);
  assert.deepEqual(forms("a1", "a2"), ["launcher"]);
  for (const chosen of [["a1"], ["a1", "a3"], ["a1", "a1"], ["a1", "a2", "a3"], ["a1", "a9"]])
    assert.deepEqual(forms(...chosen), [], chosen.join());
});

test("the new one takes the first place, costs its price and keeps the higher level", () => {
  const state = army(["slinger", "medic", "slinger"], { purse: { credits: 10 } });
  const [first, second, third] = state.squads;
  assert.ok(first && second && third);
  const levels = { ...state, squads: [{ ...first, level: 1 }, { ...second, level: 2 }, third] };
  const after = merge(mini, def, levels, 0, ["a2", "a1"], "launcher");
  assert.deepEqual(after.squads, [{ id: "a1", unit: "launcher", experience: 0, level: 2 }, third]);
  assert.deepEqual(after.purse, { credits: 1 });
  assert.throws(() => merge(mini, def, after, 0, ["a1", "a3"], "launcher"), /cannot become/);
  assert.throws(() => merge(mini, def, levels, 0, ["a1", "a2"], "medic"), /cannot become/);
  assert.throws(() => merge(mini, def, { ...levels, purse: {} }, 0, ["a1", "a2"], "launcher"), /Too little/);
  const plain = merge(mini, def, state, 0, ["a1", "a2"], "launcher");
  assert.deepEqual(readLadder(mini, def, JSON.parse(JSON.stringify(plain))), plain);
});
