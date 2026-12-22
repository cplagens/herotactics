import assert from "node:assert/strict";
import { test } from "node:test";
import { createRng, type Rng, seedRng } from "../../src/core/rng.ts";

const draw = (rng: Rng, count: number, below: number) => Array.from({ length: count }, () => rng.int(below));

test("the sequence of a seed never changes", () => {
  // Fixed values: if they differ, every replay and every generated map differs too
  assert.deepEqual(draw(createRng(seedRng(1, "map")), 6, 1000), [124, 277, 264, 955, 856, 610]);
});

test("areas and seeds have their own sequences", () => {
  const first = draw(createRng(seedRng(1, "map")), 8, 1000);
  assert.notDeepEqual(draw(createRng(seedRng(1, "world")), 8, 1000), first);
  assert.notDeepEqual(draw(createRng(seedRng(2, "map")), 8, 1000), first);
});

test("a saved state continues the sequence and is not changed by drawing", () => {
  const rng = createRng(seedRng(42, "ai"));
  draw(rng, 5, 10);
  const saved = JSON.stringify(rng.state());
  const state = JSON.parse(saved);
  const expected = draw(rng, 20, 1000);
  assert.deepEqual(draw(createRng(state), 20, 1000), expected);
  assert.equal(JSON.stringify(state), saved);
});

test("int covers its range evenly", () => {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const value of draw(createRng(seedRng(7, "map")), 60_000, 6)) counts[value] = (counts[value] ?? 0) + 1;
  assert.equal(counts.length, 6);
  assert.ok(
    counts.every((count) => count > 9_600 && count < 10_400),
    counts.join(" "),
  );
});

test("int rejects ranges it cannot serve", () => {
  const rng = createRng(seedRng(1, "map"));
  assert.equal(rng.int(1), 0);
  assert.ok(rng.int(2 ** 32) >= 0);
  for (const below of [0, -1, 1.5, Number.NaN, 2 ** 32 + 1]) assert.throws(() => rng.int(below), RangeError);
});

test("pick returns an entry and needs one", () => {
  const rng = createRng(seedRng(3, "map"));
  const seen = new Set(Array.from({ length: 100 }, () => rng.pick(["a", "b", "c"])));
  assert.deepEqual([...seen].sort(), ["a", "b", "c"]);
  assert.throws(() => rng.pick([]), RangeError);
});

test("shuffled keeps all entries, leaves the input alone and reaches every order", () => {
  const rng = createRng(seedRng(5, "map"));
  const input = Object.freeze([1, 2, 3]);
  const orders = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const result = rng.shuffled(input);
    assert.deepEqual([...result].sort(), [1, 2, 3]);
    orders.add(result.join(""));
  }
  assert.equal(orders.size, 6);
});
