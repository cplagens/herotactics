import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../../scripts/lib/cli.mjs";
import { FACTORIES, PARTS, slimEntry } from "../../scripts/lib/phaser.mjs";

const view = join(repoRoot, "src/view");
const code = readdirSync(view, { recursive: true })
  .filter((file) => file.endsWith(".ts"))
  // Types vanish, so every `Phaser.…` that is left has to exist at runtime
  .map((file) => stripTypeScriptTypes(readFileSync(join(view, file), "utf8")))
  .join("\n")
  .replaceAll(/\/\/.*|\/\*[\s\S]*?\*\//g, "");

// The types still offer the whole package, so only this and the browser would notice a missing part
test("the small Phaser has everything that the code names", async () => {
  const used = [...code.matchAll(/\bPhaser\.([\w.]+)/g)].map(([, name]) => name);
  assert.ok(used.length > 5);
  const { default: constants } = await import(join(repoRoot, "node_modules/phaser/src/const.js"));
  // `const { KeyCodes } = Phaser.Input.Keyboard` names only the group
  const has = (name) =>
    name in constants ||
    Object.keys(PARTS).some(
      (part) => name === part || name.startsWith(`${part}.`) || part.startsWith(`${name}.`),
    );
  assert.deepEqual(
    used.filter((name) => !has(name)),
    [],
  );
});

test("the small Phaser has every factory in use", () => {
  const used = [...code.matchAll(/\badd\s*\.(\w+)\(/g)].map(([, name]) => name);
  assert.ok(used.length > 0);
  assert.deepEqual(
    used.filter((name) => !FACTORIES[name]),
    [],
  );
});

test("all parts are still where this version of Phaser has them", () => {
  const files = [...slimEntry().matchAll(/"(\/[^"]+|[A-Z]:[^"]+)"/g)].map(([, file]) => file);
  assert.ok(files.length > 15);
  assert.deepEqual(
    files.filter((file) => !existsSync(file)),
    [],
  );
});
