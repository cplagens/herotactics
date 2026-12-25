// Fills dist/sw.js: which files the service worker stores, and one hash over all of them (ARCHITECTURE §8).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { repoRoot } from "./cli.mjs";

// The worker itself, and the file that only release-push.mjs asks for
const NOT_STORED = new Set(["sw.js", "version.json"]);
// Only for search engines, link previews and the install dialog: nobody needs them offline. The last two prove to
// Google and Bing whose site this is
const FOR_OTHERS =
  /^(?:robots\.txt|sitemap\.xml|llms\.txt|pictures\/.*|google[0-9a-f]+\.html|BingSiteAuth\.xml)$/;
const STORY_FILE = /^stories\/([^/]+\/[^/]+)\/./;

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const digest = (content, encoding) => createHash("sha256").update(content).digest(encoding);

// Paths of all files below `dir`, with "/" on every system, sorted
export function listFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== ".DS_Store")
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(dir.length + 1)
        .split(sep)
        .join("/"),
    )
    .sort(byText);
}

// files: [{ path, content }]
export function offlineLists(files) {
  const shell = [];
  const stories = new Map();
  for (const { path, content } of files) {
    if (NOT_STORED.has(path) || FOR_OTHERS.test(path)) continue;
    const entry = { url: path, integrity: `sha256-${digest(content, "base64")}` };
    const story = STORY_FILE.exec(path)?.[1];
    if (!story) shell.push(entry);
    else stories.set(story, [...(stories.get(story) ?? []), entry]);
  }
  const last = ({ url }) => Number(url.endsWith("/story.json"));
  return {
    shell,
    stories: [...stories].map(([path, own]) => {
      const sorted = own.sort((a, b) => last(a) - last(b));
      if (!last(sorted.at(-1))) throw new Error(`stories/${path} has no story.json`);
      return { path, files: sorted };
    }),
  };
}

// The version changes exactly when a stored file or the worker does: a rebuild never looks like an update
export function stampWorker(source, { shell, stories }, release) {
  const version = digest(JSON.stringify([source, shell, stories, release]), "hex").slice(0, 12);
  let result = source;
  for (const [marker, value] of Object.entries({ version, release, shell, stories })) {
    const line = new RegExp(`^(const [A-Z]+ = ).*(; // @build:${marker})$`, "gm");
    const count = [...source.matchAll(line)].length;
    if (count !== 1) throw new Error(`sw.js needs one line "// @build:${marker}", found ${count}`);
    result = result.replace(line, (_, start, end) => start + JSON.stringify(value) + end);
  }
  return { version, source: result };
}

export function stampDist(dist, release) {
  const files = listFiles(dist).map((path) => ({ path, content: readFileSync(join(dist, path)) }));
  const lists = offlineLists(files);
  const { version, source } = stampWorker(readFileSync(join(repoRoot, "src/sw.js"), "utf8"), lists, release);
  writeFileSync(join(dist, "sw.js"), source);
  return { version, files: lists.shell.length, stories: lists.stories.length };
}
