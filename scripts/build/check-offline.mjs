#!/usr/bin/env node
// check-offline – plays through offline use and an update of the built game in a headless browser: everything is
// stored, title, every story and a battle against the AI open without a server, the browser finds the app installable, a
// new version waits for the button on the title screen, old files are removed. In a build with world maps also that a game there is saved and survives a reload. Also reports what the Content Security Policy blocks.
// Needs an installed Chrome, Chromium or Edge (or CHROME_PATH). Works on a copy of dist/ in tmp/.
//
// Usage:   npm run build && npm run offline
import { appendFileSync, cpSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { withPage } from "../lib/browser.mjs";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";
import { listFiles, stampDist } from "../lib/sw.mjs";

helpFrom(import.meta.url);
if (!existsSync(join(repoRoot, "dist/sw.js"))) fail("dist/sw.js is missing: npm run build");
const site = join(repoRoot, "tmp/offline");
rmSync(site, { recursive: true, force: true });
cpSync(join(repoRoot, "dist"), site, { recursive: true });

// At the root, as on GitHub Pages
const BASE = "/";
const TYPES = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
  svg: "image/svg+xml",
  png: "image/png",
  webmanifest: "application/manifest+json",
};
let online = true;
const asked = [];
const server = createServer((request, response) => {
  if (!online) return request.socket.destroy();
  const path = new URL(request.url, "http://localhost").pathname.slice(BASE.length) || "index.html";
  asked.push(path);
  if (!listFiles(site).includes(path)) return response.writeHead(404).end();
  response.setHeader("Content-Type", TYPES[path.split(".").pop()] ?? "application/octet-stream");
  response.end(readFileSync(join(site, path)));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}${BASE}`;

const stories = JSON.parse(readFileSync(join(site, "stories/index.json"), "utf8"));
const CARDS = `document.querySelectorAll(".story-card").length === ${stories.length}`;
const STORED = `document.querySelectorAll(".story-start > .muted:not(:empty)").length === ${stories.length}`;
const done = (step) => console.log(`✓ ${step}`);

let problems = [];
try {
  problems = await withPage(async ({ send, evaluate, until }) => {
    // The page only tells its own origin's caches apart by name: one of another project must survive
    await send("Page.navigate", { url });
    await until(`${CARDS} && ${STORED}`);
    await evaluate(`caches.open("other-project")`);
    const before = await evaluate("caches.keys()");
    done("program and stories stored");

    const { installabilityErrors } = await send("Page.getInstallabilityErrors");
    if (installabilityErrors.length > 0)
      throw new Error(`Not installable: ${JSON.stringify(installabilityErrors)}`);
    done("installable");

    online = false;
    server.closeAllConnections();
    for (const { id } of stories) {
      await send("Page.navigate", { url: "about:blank" });
      await send("Page.navigate", { url: `${url}#story=${encodeURIComponent(id)}` });
      // The map of the story, or the figures to choose from
      await until(`Boolean(document.querySelector(".map-area canvas, .setup-screen canvas"))`);
    }
    await send("Page.navigate", { url: "about:blank" });
    await send("Page.navigate", { url });
    await until(CARDS);
    done("title and stories open offline");

    // Its worker is a file of its own, so the policy and the stored files both have to allow for it. It plays both sides,
    // so whatever the log says comes from it
    const packs = stories.map(({ path }) =>
      JSON.parse(readFileSync(join(site, "stories", path, "story.json"), "utf8")),
    );
    const { id, battles, worlds } = packs.find((pack) => pack.battles.some(({ puzzle }) => !puzzle));
    const battle = battles.find(({ puzzle }) => !puzzle);
    await evaluate(`location.hash = "#story=${id}&battle=${battle.id}"`);
    await until(`Boolean(document.querySelector(".setup-screen"))`);
    await evaluate(`document.querySelector(".setup-screen [type=submit]").click()`);
    await until(`Boolean(document.querySelector(".board-area canvas"))`);
    // A: the AI takes over
    await evaluate(`dispatchEvent(new KeyboardEvent("keydown", { key: "a", code: "KeyA", bubbles: true }))`);
    await until(`document.querySelectorAll(".battle-log li").length > 0`);
    done("battle opens offline, the AI answers");

    // Pick a faction and the first squad, then the battle in three dimensions: its code and models are files too
    const arena = packs.find(({ ladders = [], look }) => ladders.length > 0 && look.models);
    if (arena) {
      await evaluate(`location.hash = "#story=${arena.id}&ladder=${arena.ladders[0].id}"`);
      await until(`Boolean(document.querySelector(".setup-screen canvas"))`);
      await evaluate(`document.querySelector(".setup-screen [type=submit]").click()`);
      await evaluate(`document.querySelector(".unit-card button").click()`);
      await evaluate(`document.querySelector(".camp-header .primary").click()`);
      await until(`document.querySelectorAll(".board-area canvas, .board-tag").length === 3`);
      done("ladder opens offline, in three dimensions");
    }

    // Only in a build with world maps (lib/modes.mjs): end a day, reload, and it goes on where it was, also from the start of the story
    const [world] = worlds;
    if (world) {
      const DAY = `document.querySelector(".world-day")?.textContent`;
      await evaluate(`location.hash = "#story=${id}&world=${world.id}"`);
      await until(`Boolean(document.querySelector(".setup-screen [type=submit]"))`);
      await evaluate(`document.querySelector(".setup-screen [type=submit]").click()`);
      await until(`Boolean(${DAY}) && location.hash.includes("save=")`);
      const first = await evaluate(DAY);
      await evaluate(`document.querySelector(".battle-buttons .button:last-child").click()`);
      await until(`${DAY} !== ${JSON.stringify(first)}`);
      const second = await evaluate(DAY);
      // The save is written right after the day has begun
      await until(`new Promise((done) => {
      const open = indexedDB.open("herotactics-saves");
      open.onsuccess = () => {
        const all = open.result.transaction("info").objectStore("info").getAll();
        all.onsuccess = () => {
          open.result.close();
          done(all.result.some(({ kind, day }) => kind === "running" && day === 2));
        };
      };
    })`);
      await send("Page.reload");
      await until(`${DAY} === ${JSON.stringify(second)}`);
      await evaluate(`location.hash = "#story=${id}&saves="`);
      await until(`document.querySelectorAll(".saves li").length === 3`);
      done("a game on the world map survives a reload");
    }

    online = true;
    appendFileSync(join(site, "index.html"), "<!-- next version -->\n");
    // One story changes too, but only its text: the rest must come from what is stored
    const changed = stories.at(0);
    const next = `${changed.id}/next`;
    renameSync(join(site, "stories", changed.path), join(site, "stories", next));
    appendFileSync(join(site, "stories", next, "story.json"), "\n");
    const index = stories.map((entry) => (entry === changed ? { ...entry, path: next } : entry));
    writeFileSync(join(site, "stories/index.json"), JSON.stringify(index));
    asked.length = 0;
    const { version } = stampDist(site, "99.0.0");
    await send("Page.navigate", { url: "about:blank" });
    await send("Page.navigate", { url });
    await until(`Boolean(document.querySelector(".update button"))`);
    await until(`document.querySelector(".update p").textContent.includes("99.0.0")`);
    await evaluate(`window.old = true; document.querySelector(".update button").click()`);
    await until(`!window.old && ${CARDS} && ${STORED}`);
    const after = await evaluate("caches.keys()");
    const renamed = {
      [`herotactics-story-${changed.path}`]: `herotactics-story-${next}`,
    };
    const expected = before.map((name) =>
      name.startsWith("herotactics-shell-") ? `herotactics-shell-${version}` : (renamed[name] ?? name),
    );
    if (after.sort().join() !== expected.sort().join()) throw new Error(`Caches after the update: ${after}`);
    done("update on request with its number, old files removed, stories kept");
    const loaded = asked.filter((path) => path.startsWith("stories/") && path !== "stories/index.json");
    if (loaded.join() !== `stories/${next}/story.json`) throw new Error(`Loaded again: ${loaded}`);
    done("files of a story that did not change are not loaded again");
  });
} catch (error) {
  problems.push(error.message);
} finally {
  server.closeAllConnections();
  server.close();
}
if (problems.length > 0) fail(problems.join("\n✗ "));
