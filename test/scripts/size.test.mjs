import assert from "node:assert/strict";
import { test } from "node:test";
import { checkBudgets } from "../../scripts/lib/size.mjs";

const MB = 1024 * 1024;

test("adds up program, code and each story on its own", () => {
  const results = checkBudgets([
    { path: "assets/index.js", bytes: MB, gzip: 800 * 1024 },
    { path: "stories/index.json", bytes: 10, gzip: 5 },
    { path: "stories/a/1/story.json", bytes: 10 * MB, gzip: 1 },
    { path: "stories/a/1/look/x.png", bytes: 6 * MB, gzip: 1 },
    { path: "stories/b/1/story.json", bytes: 10 * MB, gzip: 1 },
  ]);
  assert.deepEqual(
    results.map(({ name, size, ok }) => [name, size, ok]),
    [
      ["code (gzip)", 800 * 1024, false],
      ["program without stories", MB + 10, true],
      ["story a", 16 * MB, false],
      ["story b", 10 * MB, true],
    ],
  );
});
