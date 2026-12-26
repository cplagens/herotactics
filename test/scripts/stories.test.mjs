import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { WORLDS } from "../../scripts/lib/modes.mjs";
import { buildStories, fixturesRoot, packDirs, readPack, storiesRoot } from "../../scripts/lib/stories.mjs";

const mini = join(fixturesRoot, "mini");
const pathOf = (files) => JSON.parse(files.get("index.json"))[0].path;

test("every pack builds: index, story.json and its files", async () => {
  const dirs = [...packDirs(storiesRoot), ...packDirs(fixturesRoot)];
  const files = await buildStories(dirs);
  const index = JSON.parse(files.get("index.json"));
  assert.equal(index.length, dirs.length);
  for (const { id, name, intro, theme, path } of index) {
    assert.ok(name.en && intro.en && theme.font && theme.colours.accent);
    const pack = JSON.parse(files.get(`${path}/story.json`));
    assert.equal(pack.id, id);
    // Nothing leads to a mode that is switched off
    if (!WORLDS) assert.deepEqual([pack.worlds, pack.recipes], [[], []]);
  }
});

test("same content gives the same path, a changed image a new one", async () => {
  const before = await buildStories([mini]);
  assert.equal(pathOf(await buildStories([mini])), pathOf(before));
  assert.ok(before.has(`${pathOf(before)}/look/amber.svg`));

  const dir = mkdtempSync(join(tmpdir(), "herotactics-story-"));
  try {
    cpSync(join(mini, "look"), join(dir, "look"), { recursive: true });
    writeFileSync(join(dir, "look/amber.svg"), "<svg/>");
    const samePack = () => import(join(mini, "story.ts"));
    assert.notEqual(pathOf(await buildStories([dir], samePack)), pathOf(before));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rejects functions, undefined and files outside look/", async () => {
  const fake = (pack) => async () => ({ default: pack });
  await assert.rejects(readPack("x", fake({ id: "x", run: () => 1 })), /data only/);
  await assert.rejects(readPack("x", fake({ id: "x", gone: undefined })), /data only/);
  const escaping = { id: "x", texts: {}, look: { assets: { a: "../story.ts" } } };
  await assert.rejects(buildStories(["x"], fake(escaping)), /outside look/);
});
