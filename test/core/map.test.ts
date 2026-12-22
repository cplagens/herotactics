import assert from "node:assert/strict";
import { test } from "node:test";
import { readMap } from "../../src/core/map.ts";

const legend = { a: "low", b: "high" };

test("reads terrain and height of every hex", () => {
  const fields = readMap({ id: "m", legend, rows: ["a0 b3", "b1 a2", "a1 a0"] });
  assert.equal(fields.size, 6);
  assert.deepEqual(fields.get("1,0"), { hex: { q: 1, r: 0 }, terrain: "high", height: 3 });
  assert.deepEqual(fields.get("0,1"), { hex: { q: 0, r: 1 }, terrain: "high", height: 1 });
  assert.deepEqual(fields.get("-1,2"), { hex: { q: -1, r: 2 }, terrain: "low", height: 1 });
});

test("names the place of a broken token", () => {
  for (const token of ["x0", "a", "ab", "a10", ""]) {
    assert.throws(() => readMap({ id: "m", legend, rows: ["a0", token] }), /Map m, row 1/);
  }
});
