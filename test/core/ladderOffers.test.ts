import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, type LadderState, recruit, startLadder } from "../../src/core/ladder.ts";
import { offersOf } from "../../src/core/ladderOffers.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def = findLadder(mini, "roster") as LadderDef;
const start: LadderState = {
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 }),
  ...{ purse: { credits: 500, parts: 9 }, won: 1 },
};

test("counts what can be paid for, and no more", () => {
  assert.deepEqual(offersOf(mini, def, start, 0), { recruits: 2, rises: 0, wares: 0 });
  const army = recruit(mini, def, start, "welder", 0);
  assert.deepEqual(offersOf(mini, def, army, 0), { recruits: 2, rises: 0, wares: 2 });
  const [first] = army.squads;
  assert.ok(first);
  const learned = { ...army, squads: [{ ...first, experience: 999 }] };
  assert.equal(offersOf(mini, def, learned, 0).rises, 1);
  // The slinger costs nothing
  assert.deepEqual(offersOf(mini, def, { ...learned, purse: {} }, 0), { recruits: 1, rises: 0, wares: 0 });
});

test("a full army has no room for anybody", () => {
  const [squad] = recruit(mini, def, start, "welder", 0).squads;
  assert.ok(squad);
  const full = { ...start, squads: ["a1", "a2", "a3"].map((id) => ({ ...squad, id })) };
  assert.equal(offersOf(mini, def, full, 0).recruits, 0);
});
