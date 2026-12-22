import assert from "node:assert/strict";
import { test } from "node:test";
import { outline, section } from "../../scripts/lib/md.mjs";

const doc = "# Top\n\n## 1. One\ntext\n\n### 1.1 Sub\nsub\n\n```sh\n# not a heading\n```\n\n## 2. Two\nend\n";

test("outline lists headings with line numbers and skips code fences", () => {
  assert.deepEqual(
    outline(doc).map((h) => [h.line, h.level, h.text]),
    [
      [1, 1, "Top"],
      [3, 2, "1. One"],
      [6, 3, "1.1 Sub"],
      [13, 2, "2. Two"],
    ],
  );
});

test("section returns a heading with its subsections, or null", () => {
  const one = section(doc, "1.");
  assert.equal(one.line, 3);
  assert.match(one.body, /1\.1 Sub/);
  assert.doesNotMatch(one.body, /2\. Two/);
  assert.equal(section(doc, "two").line, 13);
  assert.equal(section(doc, "missing"), null);
});
