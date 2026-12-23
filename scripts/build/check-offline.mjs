#!/usr/bin/env node
// check-offline – plays through offline use and an update of the built game in a headless browser: everything is
// stored, title, every story and a battle against the AI open without a server, the browser finds the app installable, a new version waits
// for the button on the title screen, old files are removed. Also reports what the Content Security Policy blocks.
// Needs an installed Chrome, Chromium or Edge (or CHROME_PATH). Works on a copy of dist/ in tmp/.
//
// Usage:   npm run build && npm run offline
import { appendFileSync, cpSync, existsSync, readFileSync, rmSync } from "node:fs";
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
const server = createServer((request, response) => {
  if (!online) return request.socket.destroy();
  const path = new URL(request.url, "http://localhost").pathname.slice(BASE.length) || "index.html";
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
      await until(`Boolean(document.querySelector(".map-area canvas"))`);
    }
    await send("Page.navigate", { url: "about:blank" });
    await send("Page.navigate", { url });
    await until(CARDS);
    done("title and stories open offline");

    // Its worker is a file of its own, so the policy and the stored files both have to allow for it. In the first
    // battle of the first story the AI has the first turn: whatever the log says without a click comes from it
    const [{ id, path }] = stories;
    const [battle] = JSON.parse(readFileSync(join(site, "stories", path, "story.json"), "utf8")).battles;
    await evaluate(`location.hash = "#story=${id}&battle=${battle.id}"`);
    await until(`Boolean(document.querySelector(".setup-screen"))`);
    await evaluate(`document.querySelector(".setup-screen [type=submit]").click()`);
    await until(`document.querySelectorAll(".battle-log li").length > 0`);
    done("battle opens offline, the AI answers");

    online = true;
    appendFileSync(join(site, "index.html"), "<!-- next version -->\n");
    const { version } = stampDist(site);
    await send("Page.navigate", { url: "about:blank" });
    await send("Page.navigate", { url });
    await until(`Boolean(document.querySelector(".update button"))`);
    await evaluate(`window.old = true; document.querySelector(".update button").click()`);
    await until(`!window.old && ${CARDS} && ${STORED}`);
    const after = await evaluate("caches.keys()");
    const expected = before.map((name) =>
      name.startsWith("herotactics-shell-") ? `herotactics-shell-${version}` : name,
    );
    if (after.sort().join() !== expected.sort().join()) throw new Error(`Caches after the update: ${after}`);
    done("update on request, old files removed, stories kept");
  });
} catch (error) {
  problems.push(error.message);
} finally {
  server.closeAllConnections();
  server.close();
}
if (problems.length > 0) fail(problems.join("\n✗ "));
