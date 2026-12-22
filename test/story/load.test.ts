import assert from "node:assert/strict";
import { test } from "node:test";
import { loadStory, loadStoryIndex } from "../../src/story/load.ts";
import mini from "../fixtures/stories/mini/story.ts";

const entry = {
  id: "mini",
  version: "1.0.0",
  name: { en: "Mini" },
  intro: { en: "Two crews." },
  theme: mini.look.theme,
  path: "mini/abc",
};
const readFrom = (files: Record<string, unknown>) => async (path: string) => files[path];

test("loads the index, then the story it points to", async () => {
  const read = readFrom({ "index.json": [entry], "mini/abc/story.json": mini });
  const [first] = await loadStoryIndex(read);
  assert.ok(first);
  assert.deepEqual(await loadStory(read, first), mini);
});

test("rejects a broken index, a wrong story and another engine version", async () => {
  await assert.rejects(loadStoryIndex(readFrom({ "index.json": {} })), /not a list/);
  const load = (pack: unknown) => loadStory(readFrom({ "mini/abc/story.json": pack }), entry);
  await assert.rejects(load(null), /does not contain/);
  await assert.rejects(load({ ...mini, id: "other" }), /does not contain/);
  await assert.rejects(load({ ...mini, engine: 2 }), /needs engine 2/);
});
