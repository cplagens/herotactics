import assert from "node:assert/strict";
import { test } from "node:test";
import { cornerLight } from "../../src/view3d/ground.ts";

test("a corner is darker the more rises beside it, and never black", () => {
  assert.equal(cornerLight(0, 0), 1);
  assert.ok(cornerLight(1, 0) < 1);
  assert.ok(cornerLight(1, 1) < cornerLight(1, 0));
  assert.equal(cornerLight(3, 3), cornerLight(2, 2));
  assert.ok(cornerLight(3, 3) > 0.5);
});
