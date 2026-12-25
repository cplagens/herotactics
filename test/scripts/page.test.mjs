import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../../scripts/lib/cli.mjs";

const SITE = "https://herotactics.github.io/";
const read = (path) => readFileSync(join(repoRoot, path), "utf8");
const page = read("index.html");

test("the facts for search engines are valid JSON", () => {
  const [, json] = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page);
  const facts = JSON.parse(json);
  assert.equal(facts.url, SITE);
  assert.equal(facts.name, "Herotactics");
});

test("everything the site says about itself leads to a file that exists", () => {
  const texts = [page, read("public/robots.txt"), read("public/sitemap.xml"), read("public/llms.txt")];
  const own = texts.flatMap((text) => [...text.matchAll(/https:\/\/herotactics\.github\.io\/([^\s"<)#]*)/g)]);
  const files = new Set(own.map(([, path]) => path).filter(Boolean));
  assert.ok(files.has("pictures/social.jpg") && files.has("llms.txt") && files.has("sitemap.xml"));
  for (const file of files) assert.ok(existsSync(join(repoRoot, "public", file)), file);
});

test("the summary for agents names documents and stories that exist", () => {
  const summary = read("public/llms.txt");
  const documents = [...summary.matchAll(/herotactics\.github\.io\/main\/([^\s)]+)/g)].map(
    ([, path]) => path,
  );
  assert.ok(documents.length > 3);
  for (const path of documents) assert.ok(existsSync(join(repoRoot, path)), path);
  for (const [, id] of summary.matchAll(/#story=([\w-]+)/g))
    assert.ok(existsSync(join(repoRoot, "stories", id, "story.ts")), id);
});
