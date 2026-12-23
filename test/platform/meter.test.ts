import assert from "node:assert/strict";
import { test } from "node:test";
import { createCounter } from "../../src/platform/meter.ts";
import { meterText } from "../../src/ui/meterPanel.ts";

test("counts pictures, keeps the worst second, and ignores time in the background", () => {
  const counter = createCounter();
  let now = 0;
  const run = (seconds: number, gap: number) => {
    for (const end = now + seconds * 1000; now < end; now += gap) counter.frame(now);
  };
  run(3, 20);
  assert.deepEqual(counter.rates(), { rate: 50, lowest: 50 });
  now += 60_000;
  run(8, 20);
  assert.equal(counter.rates().lowest, 50);
  run(3, 100);
  assert.ok(counter.rates().lowest <= 11);
  run(10, 20);
  assert.deepEqual(counter.rates().rate, 50);
});

test("says only what the browser tells", () => {
  const reading = { rate: 60, lowest: 41, ai: null, stored: null, kept: false, memory: null };
  assert.equal(meterText(reading), "60 fps, lowest 41");
  const all = { ...reading, ai: { last: 12, most: 340 }, stored: 3_400_000, kept: true, memory: 52_000_000 };
  assert.equal(
    meterText(all),
    "60 fps, lowest 41 · AI 12 ms, longest 340 · Storage 3.4 MB, protected · Memory 52.0 MB",
  );
});
