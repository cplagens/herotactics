import assert from "node:assert/strict";
import { test } from "node:test";
import { createPace, qualityOf } from "../../src/view3d/quality.ts";

/** Plays `seconds` at the rate that `rateOf` gives for the step of now. Returns all steps on the way. */
function play(seconds: number, rateOf: (step: number) => number) {
  const pace = createPace();
  const steps = [pace.step()];
  for (let time = 0; time < seconds * 1000; ) {
    const passed = 1000 / rateOf(pace.step());
    time += passed;
    if (pace.frame(passed)) steps.push(pace.step());
  }
  return steps;
}

test("a fast device keeps everything", () => {
  assert.deepEqual(
    play(60, () => 60),
    [0],
  );
});

test("a slow device gives up only as much as it needs", () => {
  assert.deepEqual(
    play(60, (step) => (step < 2 ? 25 + step : 50)),
    [0, 1, 2],
  );
});

test("a device that is a little faster at the end stays there", () => {
  assert.deepEqual(
    play(60, (step) => 15 + 5 * step),
    [0, 1, 2, 3],
  );
});

test("where giving up does not help, everything comes back for good", () => {
  assert.deepEqual(
    play(120, () => 30),
    [0, 1, 2, 3, 0],
  );
});

test("a page in the background is not a slow device", () => {
  const pace = createPace();
  for (let index = 0; index < 600; index++) pace.frame(index % 20 === 0 ? 5000 : 16);
  assert.equal(pace.step(), 0);
});

test("a choice by hand does not ask how fast it runs", () => {
  assert.equal(qualityOf("rich", 3).extras, true);
  assert.equal(qualityOf("plain", 0).extras, false);
  assert.deepEqual({ ...qualityOf("auto", 0), glow: true }, qualityOf("rich", 0));
});

test("glow is only for whoever asks for the rich picture", () => {
  assert.equal(qualityOf("rich", 0).glow, true);
  assert.equal(qualityOf("auto", 0).glow, false);
  assert.equal(qualityOf("plain", 0).glow, false);
});
