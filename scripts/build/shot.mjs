#!/usr/bin/env node
// shot – headless screenshot of the running app, with the fixture stories. Needs an installed Chrome, Chromium or
// Edge (or CHROME_PATH). Behaves like a phone with a touch screen.
//
// Usage:   npm run shot -- ["#story=mini"] [--width 844] [--height 390] [--tap 400,200] [--lang de]
//          [--run "<JavaScript in the page, before the tap>"] [--out tmp/shot.png]
// Output:  path of the picture; errors of the page and exit code 1 if there were any
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { createServer } from "vite";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

const BROWSERS = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];
const TIMEOUT = 30_000;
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
const browser = BROWSERS.find((path) => path && existsSync(path));
if (!browser) fail("No Chrome, Chromium or Edge found: set CHROME_PATH");

const out = resolve(repoRoot, values.out);
const profile = mkdtempSync(join(tmpdir(), "herotactics-shot-"));
const problems = [];
let server;
let chrome;
try {
  server = await createServer({ root: repoRoot, logLevel: "error", server: { port: 0, host: "127.0.0.1" } });
  await server.listen();
  const { port } = server.httpServer.address();
  chrome = spawn(
    browser,
    [
      "--headless=new",
      "--remote-debugging-pipe",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--hide-scrollbars",
      // WebGL without a graphics card
      "--enable-unsafe-swiftshader",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
  );
  await Promise.race([
    takeShot(connect(chrome), `http://127.0.0.1:${port}/${positionals[0] ?? ""}`),
    new Promise((_, reject) => chrome.once("error", reject)),
    sleep(TIMEOUT, null, { ref: false }).then(() => {
      throw new Error(`Not ready after ${TIMEOUT / 1000} s`);
    }),
  ]);
} catch (error) {
  problems.push(error.message);
} finally {
  if (chrome?.pid && chrome.exitCode === null) {
    const gone = new Promise((done) => chrome.once("exit", done));
    chrome.kill();
    await gone;
  }
  await server?.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
if (problems.length > 0) fail(problems.join("\n✗ "));
console.log(`✓ ${out} (${width} × ${height})`);

async function takeShot(send, url) {
  const { targetInfos } = await send("Target.getTargets");
  const { targetId } = targetInfos.find(({ type }) => type === "page");
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  await page("Runtime.enable");
  await page("Page.enable");
  await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
  await page("Emulation.setTouchEmulationEnabled", { enabled: true });
  await page("Page.addScriptToEvaluateOnNewDocument", {
    source: `localStorage.setItem("herotactics-language", ${JSON.stringify(values.lang)})`,
  });
  await page("Page.navigate", { url });
  const ready = `Boolean(document.querySelector("#app > *") && !document.querySelector("#app[aria-busy]"))`;
  while (!(await page("Runtime.evaluate", { expression: ready })).result.value) await sleep(100);
  await sleep(SETTLE);
  if (values.run) {
    const { exceptionDetails } = await page("Runtime.evaluate", {
      expression: values.run,
      awaitPromise: true,
    });
    if (exceptionDetails)
      throw new Error(`--run: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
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

// DevTools protocol over pipes: JSON messages, each ended by a zero byte. No port, no package.
function connect({ stdio }) {
  const waiting = new Map();
  let lastId = 0;
  let rest = "";
  stdio[4].setEncoding("utf8").on("data", (chunk) => {
    const messages = (rest + chunk).split("\0");
    rest = messages.pop();
    for (const text of messages) receive(JSON.parse(text));
  });
  // Closing the browser breaks the pipe, that is no error
  stdio[3].on("error", () => {});
  function receive({ id, result, error, method, params }) {
    if (method === "Runtime.exceptionThrown") {
      const { text, exception } = params.exceptionDetails;
      problems.push(`page: ${exception?.description ?? text}`);
    }
    if (method === "Runtime.consoleAPICalled" && params.type === "error") {
      problems.push(`console: ${params.args.map((arg) => arg.description ?? arg.value).join(" ")}`);
    }
    const call = waiting.get(id);
    if (!call) return;
    waiting.delete(id);
    if (error) call.reject(new Error(error.message));
    else call.resolve(result);
  }
  return (method, params = {}, sessionId = undefined) =>
    new Promise((resolve, reject) => {
      const id = ++lastId;
      waiting.set(id, { resolve, reject });
      stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
}
