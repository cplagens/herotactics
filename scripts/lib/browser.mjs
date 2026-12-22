// Drives an installed Chrome, Chromium or Edge without a window, over the DevTools protocol. No package needed.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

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

// Opens an empty page and calls run({ send, evaluate, until }). Returns the errors the page reported,
// including what its Content Security Policy blocked. Throws if `run` does or if it takes too long.
export async function withPage(run, { timeout = 30_000 } = {}) {
  const browser = BROWSERS.find((path) => path && existsSync(path));
  if (!browser) throw new Error("No Chrome, Chromium or Edge found: set CHROME_PATH");
  const profile = mkdtempSync(join(tmpdir(), "herotactics-browser-"));
  const problems = [];
  const chrome = spawn(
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
  try {
    await Promise.race([
      openPage(connect(chrome, problems)).then(run),
      new Promise((_, reject) => chrome.once("error", reject)),
      sleep(timeout, null, { ref: false }).then(() => {
        throw new Error([`Not ready after ${timeout / 1000} s`, ...problems].join("\n✗ "));
      }),
    ]);
  } finally {
    if (chrome.pid && chrome.exitCode === null) {
      const gone = new Promise((done) => chrome.once("exit", done));
      chrome.kill();
      await gone;
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
  return problems;
}

async function openPage(send) {
  const { targetInfos } = await send("Target.getTargets");
  const { targetId } = targetInfos.find(({ type }) => type === "page");
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  for (const domain of ["Runtime", "Page", "Log"]) await page(`${domain}.enable`);
  // The value of an expression in the page; promises are awaited
  async function evaluate(expression) {
    const { result, exceptionDetails } = await page("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
  async function until(expression) {
    // A page that is just changing has no context to ask
    while (!(await evaluate(expression).catch(() => false))) await sleep(100);
  }
  return { send: page, evaluate, until };
}

// DevTools protocol over pipes: JSON messages, each ended by a zero byte. No port, no package.
function connect({ stdio }, problems) {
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
    if (method === "Log.entryAdded" && params.entry.source === "security") {
      problems.push(`security: ${params.entry.text}`);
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
