// The import and determinism rules live in Biome plugins (scripts/lint/). A plugin that no longer matches
// anything fails silently, so this test runs Biome on small files with known violations.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { repoRoot } from "../../scripts/lib/cli.mjs";

const plugins = ["layers", "determinism", "dom-sinks"].map((name) => `scripts/lint/${name}.grit`);
const biome = join(repoRoot, "node_modules/@biomejs/biome/bin/biome");

// path, code, is it allowed?
const cases = [
  ["src/core/battle/a.ts", 'import { h } from "../hex.ts";', true],
  ["src/core/b.ts", 'import type { S } from "../story/s.ts";', true],
  ["src/core/c.ts", 'export type { S } from "../story/s.ts";', true],
  ["src/core/d.ts", 'export const text = "../view/x.ts";', true],
  ["src/core/e.ts", 'import { s } from "../story/s.ts";', false],
  ["src/core/f.ts", 'import { type S } from "../story/s.ts";', false],
  ["src/core/battle/g.ts", 'import { v } from "../../view/v.ts";', false],
  ["src/core/h.ts", 'import {\n  u,\n} from "../ui/u.ts";', false],
  ["src/core/i.ts", 'import "../ui/u.ts";', false],
  ["src/core/j.ts", 'export { v } from "../view/v.ts";', false],
  ["src/core/k.ts", 'const v = await import("../view/v.ts");', false],
  ["src/core/l.ts", 'import fs from "node:fs";', false],
  ["src/story/a.ts", 'import type { H } from "../core/hex.ts";', false],
  ["src/ai/a.ts", 'import { h } from "../core/hex.ts";', true],
  ["src/ai/b.ts", 'import type { S } from "../story/s.ts";', false],
  ["src/session/a.ts", 'import { a } from "../ai/a.ts";', true],
  ["src/session/b.ts", 'import { v } from "../view/v.ts";', false],
  ["src/view/a.ts", 'import Phaser from "phaser";', true],
  ["src/view/b.ts", 'import pixi from "pixi.js";', false],
  ["src/view/c.ts", 'import type { S } from "../session/s.ts";', true],
  ["src/view/d.ts", 'import { s } from "../session/s.ts";', false],
  ["src/view/e.ts", 'import { v } from "../view3d/v.ts";', false],
  ["src/view3d/a.ts", 'import { Group } from "three";', true],
  ["src/view3d/b.ts", 'import Phaser from "phaser";', false],
  ["src/view3d/c.ts", 'import { v } from "../view/v.ts";', true],
  ["src/view3d/d.ts", 'import { u } from "../ui/u.ts";', false],
  ["src/core/n.ts", 'import { v } from "../view3d/v.ts";', false],
  ["src/ui/a.ts", 'import Phaser from "phaser";', false],
  ["src/i18n/a.ts", 'import { u } from "../ui/u.ts";', false],
  ["src/platform/a.ts", 'import type { G } from "../core/state.ts";', true],
  ["src/platform/b.ts", 'import { g } from "../core/state.ts";', false],
  ["src/main.ts", 'import { v } from "./view/v.ts";', true],
  ["src/other.ts", 'import Phaser from "phaser";', false],
  ["stories/one/story.ts", 'import type { S } from "../../src/story/s.ts";', true],
  ["stories/one/factions/a.ts", 'import { r } from "../resources.ts";', true],
  ["stories/one/b.ts", 'import { t } from "../two/t.ts";', false],
  ["stories/one/factions/c.ts", 'import { t } from "../../two/t.ts";', false],
  ["stories/one/d.ts", 'import { h } from "../../src/core/hex.ts";', false],
  ["src/core/m.ts", "export const n = Math.random();", false],
  ["src/ai/m.ts", "export const n = Date.now();", false],
  ["src/story/m.ts", "export const n = new Date();", false],
  ["src/view/m.ts", "export const n = Date.now();", true],
  ["src/ui/n.ts", 'document.body.innerHTML = "<b>x</b>";', false],
  ["src/ui/o.ts", 'document.body.textContent = "x";', true],
];

let dir;
let hits;

before(() => {
  dir = mkdtempSync(join(tmpdir(), "herotactics-lint-"));
  for (const plugin of plugins) {
    mkdirSync(dirname(join(dir, plugin)), { recursive: true });
    cpSync(join(repoRoot, plugin), join(dir, plugin));
  }
  writeFileSync(
    join(dir, "biome.json"),
    JSON.stringify({ root: true, plugins: plugins.map((p) => `./${p}`) }),
  );
  for (const [path, code] of cases) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), `${code}\n`);
  }
  const args = [
    biome,
    "lint",
    "--only=plugin",
    "--max-diagnostics=none",
    "--reporter=json",
    "src",
    "stories",
  ];
  const run = spawnSync(process.execPath, args, { cwd: dir, encoding: "utf8" });
  const { diagnostics } = JSON.parse(run.stdout);
  const broken = diagnostics.find((d) => !/ARCHITECTURE/.test(d.message));
  assert.equal(broken, undefined, `plugin does not run: ${broken?.message}`);
  hits = new Set(diagnostics.map((d) => d.location.path.replaceAll("\\", "/")));
});

after(() => rmSync(dir, { recursive: true, force: true }));

for (const [path, code, allowed] of cases) {
  test(`${allowed ? "allowed" : "rejected"}: ${path}: ${code.replace(/\s+/g, " ")}`, () => {
    assert.equal(hits.has(path), !allowed);
  });
}
