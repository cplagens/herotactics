import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../../scripts/lib/cli.mjs";
import { offlineLists, stampWorker } from "../../scripts/lib/sw.mjs";

const source = readFileSync(join(repoRoot, "src/sw.js"), "utf8");
const files = [
  { path: "google0123abcd.html", content: "proof" },
  { path: "index.html", content: "page" },
  { path: "llms.txt", content: "summary" },
  { path: "pictures/social.jpg", content: "picture" },
  { path: "robots.txt", content: "all" },
  { path: "sitemap.xml", content: "address" },
  { path: "stories/a/123/look/z.svg", content: "picture" },
  { path: "stories/a/123/story.json", content: "{}" },
  { path: "stories/a/123/zone.json", content: "{}" },
  { path: "stories/index.json", content: "[]" },
  { path: "sw.js", content: source },
  { path: "version.json", content: "{}" },
];

test("the story index belongs to the program, files for search engines do not, story.json comes last in its story", () => {
  const { shell, stories } = offlineLists(files);
  assert.deepEqual(
    shell.map(({ url }) => url),
    ["index.html", "stories/index.json"],
  );
  assert.deepEqual(
    stories.map(({ path, files }) => [path, files.map(({ url }) => url.split("/").at(-1))]),
    [["a/123", ["z.svg", "zone.json", "story.json"]]],
  );
  assert.match(shell[0].integrity, /^sha256-[A-Za-z0-9+/]{43}=$/);
});

test("a story without story.json is an error", () => {
  assert.throws(() => offlineLists([{ path: "stories/a/123/x.svg", content: "" }]), /story\.json/);
});

test("the version changes with the content only", () => {
  const stamp = (list, release = "1.2.3") => stampWorker(source, offlineLists(list), release);
  const { version, source: stamped } = stamp(files);
  assert.equal(stamp(files).version, version);
  assert.ok(stamped.includes(`const VERSION = "${version}";`));
  assert.ok(stamped.includes('const RELEASE = "1.2.3";'));
  assert.notEqual(stamp(files, "1.2.4").version, version);
  const other = files.map((file) => (file.path === "index.html" ? { ...file, content: "new" } : file));
  assert.notEqual(stamp(other).version, version);
  assert.throws(() => stampWorker("", offlineLists(files), "1.2.3"), /@build:version/);
});

test("the manifest names only pictures that exist", () => {
  const manifest = JSON.parse(readFileSync(join(repoRoot, "public/manifest.webmanifest"), "utf8"));
  for (const { src } of [...manifest.icons, ...manifest.screenshots])
    assert.ok(existsSync(join(repoRoot, "public", src)), src);
});
