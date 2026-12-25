import assert from "node:assert/strict";
import { test } from "node:test";
import { keyOf } from "../../src/ui/keys.ts";

const press = (key: string, more: Partial<Parameters<typeof keyOf>[0]> = {}) =>
  keyOf({
    ...{ key, code: "", shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, repeat: false },
    ...more,
  });

test("keys are known by what is printed on them, large or small", () => {
  assert.equal(press("w"), "W");
  assert.equal(press("W", { shiftKey: true }), "W");
  assert.equal(press("3", { code: "Digit3" }), "3");
  assert.equal(press("?", { code: "Minus", shiftKey: true }), "?");
  assert.equal(press("Enter"), "Enter");
  assert.equal(press("ArrowUp"), null);
});

test("the digits of a French keyboard work without Shift", () => {
  assert.equal(press("&", { code: "Digit1" }), "1");
  assert.equal(press("1", { code: "Digit1", shiftKey: true }), "1");
});

test("taking back works with Command and Ctrl, everything else with them belongs to the browser", () => {
  assert.equal(press("z", { metaKey: true }), "Z");
  assert.equal(press("z", { ctrlKey: true }), "Z");
  assert.equal(press("z", { metaKey: true, shiftKey: true }), null);
  assert.equal(press("w", { metaKey: true }), null);
  assert.equal(press("a", { altKey: true }), null);
  assert.equal(press("w", { repeat: true }), null);
});
