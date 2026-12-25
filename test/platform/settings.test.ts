import assert from "node:assert/strict";
import { test } from "node:test";
import { usualSpeed } from "../../src/platform/settings.ts";

test("figures begin at half speed on a computer and at full speed on a phone, however it is held", () => {
  assert.equal(usualSpeed(390), 1);
  assert.equal(usualSpeed(860), 0.5);
  assert.equal(usualSpeed(2160), 0.5);
});
