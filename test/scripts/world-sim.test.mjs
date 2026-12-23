import assert from "node:assert/strict";
import { test } from "node:test";
import { playWorldGame, worldText } from "../../scripts/lib/world-sim.mjs";
import mini from "../fixtures/stories/mini/story.ts";

test("a game goes on day after day, and the same seed gives the same one", () => {
  const options = { days: 6, seed: 2, log: true };
  const one = playWorldGame(mini, "yard", options);
  assert.ok(one.day === 7 || one.winner);
  assert.deepEqual(playWorldGame(mini, "yard", options), one);
  assert.ok(one.lines[0].startsWith("1 amber: "));
  assert.equal(worldText([{ ...one, lines: [] }]).split("\n").length, 2 + one.factions.length);
});

test("two levels against each other: swapped, the other faction plays the stronger one", () => {
  const options = { days: 2, seed: 2, level: "easy", versus: "hard" };
  const levels = (swapped) => playWorldGame(mini, "yard", { ...options, swapped }).levels;
  assert.deepEqual(levels(false), { amber: "easy", violet: "hard" });
  assert.deepEqual(levels(true), { amber: "hard", violet: "easy" });
  assert.match(worldText([playWorldGame(mini, "yard", options)]), /levels {2}easy \d won, \d ahead · hard/);
});
