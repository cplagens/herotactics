import assert from "node:assert/strict";
import { test } from "node:test";
import { firstDifference, playReplay } from "../../scripts/lib/replay.mjs";
import mini from "../fixtures/stories/mini/story.ts";
import { yard } from "../fixtures/world.ts";

test("plays commands until the rules refuse one", () => {
  const end = { type: "endDay" };
  const good = playReplay(mini, { from: yard(), commands: [end, end] });
  assert.equal(good.state.world.day, 3);
  assert.equal(good.lines[0], "1. endDay {}: dayStarted, supplied");
  const bad = playReplay(mini, { from: yard(), commands: [end, { type: "closeBattle" }] });
  assert.equal(bad.refused, "2. closeBattle {}: noBattle");
});

test("names the first difference", () => {
  assert.equal(firstDifference({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }), null);
  assert.equal(firstDifference({ a: [1, 2] }, { a: [1, 3] }), "state.a.1: saved 2, replayed 3");
  assert.equal(firstDifference({ a: null }, { a: {} }), "state.a: saved null, replayed {}");
});
