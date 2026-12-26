// Solving all puzzles of the arena takes seconds, so several test files share them: node runs files at the same time.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { judge } from "../../scripts/lib/puzzle.mjs";
import { readPack, storiesRoot } from "../../scripts/lib/stories.mjs";

const SHARES = 3;

/** `share`: from 0. Together the files test every puzzle there is, also new ones. */
export function testPuzzles(share) {
  test(`puzzles of the arena can be solved, and need everybody (${share + 1} of ${SHARES})`, async () => {
    const arena = await readPack(join(storiesRoot, "arena"));
    const puzzles = arena.battles.filter(({ puzzle }) => puzzle).filter((_, at) => at % SHARES === share);
    assert.ok(puzzles.length > 0);
    for (const def of puzzles) {
      const { lines, idle } = judge(arena, def);
      assert.ok(lines > 0 && !idle, def.id);
    }
  });
}
