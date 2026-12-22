#!/usr/bin/env node
// shot – headless screenshot of the running app, with the fixture stories. Needs an installed Chrome, Chromium or
// Edge (or CHROME_PATH). Behaves like a phone with a touch screen.
//
// Usage:   npm run shot -- ["#story=mini"] [--width 844] [--height 390] [--tap 400,200] [--lang de]
//          [--run "<JavaScript in the page, before the tap>"] [--out tmp/shot.png]
// Output:  path of the picture; errors of the page and exit code 1 if there were any
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { createServer } from "vite";
import { withPage } from "../lib/browser.mjs";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

// Phaser paints a moment after the page has reported ready
const SETTLE = 600;

helpFrom(import.meta.url);
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: "string", default: "844" },
    height: { type: "string", default: "390" },
    tap: { type: "string" },
    run: { type: "string" },
    lang: { type: "string", default: "de" },
    out: { type: "string", default: "tmp/shot.png" },
  },
});
const [width, height] = [Number(values.width), Number(values.height)];
if (!(width > 0 && height > 0)) fail("--width and --height are pixels");
const tap = values.tap?.split(",").map(Number);
if (tap && (tap.length !== 2 || tap.some(Number.isNaN))) fail("--tap needs x,y in pixels");

const out = resolve(repoRoot, values.out);
const problems = [];
let server;
try {
  server = await createServer({ root: repoRoot, logLevel: "error", server: { port: 0, host: "127.0.0.1" } });
  await server.listen();
  const { port } = server.httpServer.address();
  const url = `http://127.0.0.1:${port}/${positionals[0] ?? ""}`;
  problems.push(...(await withPage((page) => takeShot(page, url))));
} catch (error) {
  problems.push(error.message);
} finally {
  await server?.close();
}
if (problems.length > 0) fail(problems.join("\n✗ "));
console.log(`✓ ${out} (${width} × ${height})`);

async function takeShot({ send: page, evaluate, until }, url) {
  await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
  await page("Emulation.setTouchEmulationEnabled", { enabled: true });
  await page("Page.addScriptToEvaluateOnNewDocument", {
    source: `localStorage.setItem("herotactics-language", ${JSON.stringify(values.lang)})`,
  });
  await page("Page.navigate", { url });
  await until(`Boolean(document.querySelector("#app > *") && !document.querySelector("#app[aria-busy]"))`);
  await sleep(SETTLE);
  if (values.run) {
    await evaluate(values.run);
    await sleep(SETTLE);
  }
  if (tap) {
    const [x, y] = tap;
    await page("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await page("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(SETTLE);
  }
  const { data } = await page("Page.captureScreenshot", { format: "png" });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(data, "base64"));
}
