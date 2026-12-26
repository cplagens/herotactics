// Whether a story opens with its ladder or with a map.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BattleDef, StoryPack } from "../../src/story/types.ts";
import { ladderOnly } from "../../src/ui/ladder/ladderSetup.ts";
import mini from "../fixtures/stories/mini/story.ts";

test("something to practise does not keep a story from being a ladder, a battle of its own does", () => {
  const [battle] = mini.battles as readonly BattleDef[];
  assert.ok(battle);
  const alone: StoryPack = { ...mini, worlds: [], recipes: [] };
  const ladder = mini.ladders?.[0];
  assert.equal(ladderOnly({ ...alone, battles: [] }), ladder);
  assert.equal(ladderOnly({ ...alone, battles: [{ ...battle, practice: true }] }), ladder);
  assert.equal(ladderOnly({ ...alone, battles: [{ ...battle, practice: false }] }), null);
});
