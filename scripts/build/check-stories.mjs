#!/usr/bin/env node
// check-stories – checks all story packs, the fixture story too, and that src/ names none of them
// (ARCHITECTURE §7.4): references, value ranges, maps, texts in every language, colours, images.
//
// Usage:   node scripts/build/check-stories.mjs
// Output:  one line per problem, exit code 1 if there is any
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";
import { fixturesRoot, packDirs, readPack, storiesRoot } from "../lib/stories.mjs";
import { checkPack, findStoryNames } from "../lib/story-checks.mjs";

helpFrom(import.meta.url);
const problems = [];
const packs = [];
for (const dir of [...packDirs(storiesRoot), ...packDirs(fixturesRoot)]) {
  const pack = await readPack(dir);
  packs.push(pack);
  for (const problem of checkPack(pack, dir)) problems.push(`${basename(dir)}: ${problem}`);
}

const sources = readdirSync(join(repoRoot, "src"), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(?:ts|css)$/.test(entry.name))
  .map((entry) => join(entry.parentPath, entry.name));
for (const file of [...sources, join(repoRoot, "index.html")]) {
  for (const { line, name } of findStoryNames(readFileSync(file, "utf8"), packs)) {
    problems.push(`${relative(repoRoot, file)}:${line}: names "${name}" from a story`);
  }
}

for (const problem of problems) console.error(problem);
if (problems.length > 0) fail(`${problems.length} problem(s) in stories`);
console.log(`✓ ${packs.length} stories, ${sources.length} source files`);
