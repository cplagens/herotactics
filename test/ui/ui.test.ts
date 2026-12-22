import assert from "node:assert/strict";
import { test } from "node:test";
import { describeField } from "../../src/ui/fieldPanel.ts";
import { storyFrom, storyHash } from "../../src/ui/route.ts";
import { themeVars } from "../../src/ui/theme.ts";
import mini from "../fixtures/stories/mini/story.ts";

const hex = { q: 0, r: 0 };

test("describes a hex in the words of the story", () => {
  assert.deepEqual(describeField(mini, { hex, terrain: "rubble", height: 1 }), {
    name: "Rubble",
    facts: ["Height 1", "Movement cost 2"],
  });
  assert.deepEqual(describeField(mini, { hex, terrain: "bulkhead", height: 0 }).facts[1], "Impassable");
});

test("the address names the story", () => {
  assert.equal(storyFrom(storyHash("a-b.c")), "a-b.c");
  assert.equal(storyFrom(""), null);
  assert.equal(storyFrom("#"), null);
});

test("a theme becomes CSS variables", () => {
  const vars = themeVars(mini.look.theme);
  assert.equal(vars["--accent"], mini.look.theme.colours.accent);
  assert.equal(vars["--font"], mini.look.theme.font);
});
