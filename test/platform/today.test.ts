import assert from "node:assert/strict";
import { test } from "node:test";
import { dateText, dayOf } from "../../src/platform/today.ts";

test("a day is the one of the calendar on the wall, from midnight to midnight", () => {
  const morning = dayOf(new Date(2026, 11, 26, 0, 1));
  assert.equal(dayOf(new Date(2026, 11, 26, 23, 59)), morning);
  assert.equal(dayOf(new Date(2026, 11, 27, 0, 0)), morning + 1);
  // Over the change of the clocks as well
  assert.equal(dayOf(new Date(2026, 2, 30)) - dayOf(new Date(2026, 2, 28)), 2);
  assert.equal(dateText(morning, "de"), "26. Dezember 2026");
  assert.equal(dateText(morning, "en"), "December 26, 2026");
});
