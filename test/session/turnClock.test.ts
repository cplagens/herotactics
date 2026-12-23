import assert from "node:assert/strict";
import { test } from "node:test";
import { clockText, timeLimitFrom, turnClock } from "../../src/session/turnClock.ts";

test("the clock counts one turn, stands still without one and begins anew with the next", () => {
  const clock = turnClock();
  assert.equal(clock(0, "a", "2"), 120_000);
  assert.equal(clock(1000, "a", "2"), 119_000);
  // A battle in between
  assert.equal(clock(2000, null, "2"), 119_000);
  assert.equal(clock(90_000, null, "2"), 119_000);
  assert.equal(clock(91_000, "a", "2"), 119_000);
  assert.equal(clock(91_500, "a", "2"), 118_500);
  assert.equal(clock(92_000, "b", "2"), 120_000);
});

test("a device that was asleep costs nobody their turn, and without a limit there is no time", () => {
  const clock = turnClock();
  clock(0, "a", "2");
  assert.equal(clock(500_000, "a", "2"), 118_000);
  assert.equal(clock(501_000, "a", "0"), null);
});

test("the time never falls below zero", () => {
  const clock = turnClock();
  let left: number | null = null;
  for (let now = 0; now <= 130_000; now += 1000) left = clock(now, "a", "2");
  assert.equal(left, 0);
});

test("time as people read it, and only known limits", () => {
  assert.deepEqual([120_000, 60_500, 9_000, 0].map(clockText), ["2:00", "1:01", "0:09", "0:00"]);
  assert.deepEqual(["5", "7", null].map(timeLimitFrom), ["5", "0", "0"]);
});
