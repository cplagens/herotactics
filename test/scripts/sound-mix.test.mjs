import assert from "node:assert/strict";
import { test } from "node:test";
import { loudness, mixed, RATE, trimmed } from "../../scripts/lib/sound-mix.mjs";

const tone = (milliseconds, level) =>
  Float32Array.from({ length: (milliseconds / 1000) * RATE }, (_, index) => level * Math.sin(index / 10));
const silence = (milliseconds) => new Float32Array((milliseconds / 1000) * RATE);
const joined = (...parts) => Float32Array.from(parts.flatMap((part) => [...part]));

test("silence around a sound goes, so that it is heard at once", () => {
  const { length } = trimmed(joined(silence(200), tone(100, 0.5), silence(300)));
  assert.ok(Math.abs(length / RATE - 0.1) < 0.005);
  assert.throws(() => trimmed(silence(10)), /silence/);
});

test("quiet and loud sources end up equally loud", () => {
  const [quiet, loud] = [0.01, 0.9].map((level) => loudness(mixed([{ samples: tone(200, level) }])));
  assert.ok(Math.abs(quiet - loud) < 0.01);
});

test("layers begin at their time, slower ones last longer", () => {
  const samples = tone(100, 0.5);
  assert.ok(Math.abs(mixed([{ samples }, { samples, at: 150 }]).length / RATE - 0.25) < 0.01);
  assert.ok(Math.abs(mixed([{ samples, speed: 0.5 }]).length / RATE - 0.2) < 0.01);
  assert.ok(Math.abs(mixed([{ samples, cut: 40 }]).length / RATE - 0.04) < 0.01);
});
