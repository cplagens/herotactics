#!/usr/bin/env node
// play – goes through the running app by the names of its buttons, for whole flows that a single screenshot cannot show.
//
// Usage:   npm run play -- "#story=great-ebb&world=three-fords" <step> …
//          a step is the text of a button, link or card to press (waits until it is there and can be pressed), or
//          "?text"  waits until the page shows this text      "=name"  takes a screenshot: tmp/name.png
//          "@path"  gives this file to the page, as somebody would who imports a save
//          "^Tab"   presses a key by its name, with the focus where it is: ^ArrowUp, ^Enter, ^Escape, ^q
//          "*x,y"   taps a place on the screen, "*x,y,x,y" drags from one to the other
//          "+a=b"   keeps b as the setting a and loads the page anew (src/platform/settings.ts)
//          "!"      prints the text of what is open on top     "~500"  waits so many milliseconds
//          [--width 844] [--height 390] [--lang de] [--wait 8: seconds for each step] [--mouse: a computer, not a phone]
// Example: npm run play -- "#story=mini&world=yard" "Spiel starten" "Nächstes Ziel" "!" =yard
// Output:  one line per step; the step that failed and exit code 1, or errors of the page
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { createServer } from "vite";
import { withPage } from "../lib/browser.mjs";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

helpFrom(import.meta.url);
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: "string", default: "844" },
    height: { type: "string", default: "390" },
    lang: { type: "string", default: "de" },
    wait: { type: "string", default: "8" },
    mouse: { type: "boolean", default: false },
  },
});
const [address = "", ...steps] = positionals;
const [width, height] = [Number(values.width), Number(values.height)];

// What lies on top: an open dialog hides the rest from everyone, so also from here
const TOP = `([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.querySelector("#app"))`;
const press = (text) => `(() => {
  const wanted = ${JSON.stringify(text)};
  const all = [...${TOP}.querySelectorAll("button, a, label, summary")].filter((one) => one.offsetParent !== null || one.closest("dialog"));
  const named = (one) => [one.textContent.trim(), one.getAttribute("aria-label") ?? ""];
  const hit = all.find((one) => named(one).includes(wanted)) ?? all.find((one) => named(one).some((name) => name.startsWith(wanted)));
  if (!hit || hit.getAttribute("aria-disabled") === "true") return false;
  hit.click();
  return true;
})()`;

const server = await createServer({
  root: repoRoot,
  logLevel: "error",
  server: { port: 0, host: "127.0.0.1" },
});
await server.listen();
const problems = [];
try {
  const url = `http://127.0.0.1:${server.httpServer.address().port}/${address}`;
  const timeout = (steps.length + 2) * Number(values.wait) * 1000;
  problems.push(...(await withPage((page) => walk(page, url), { timeout })));
} catch (error) {
  problems.push(error.message);
} finally {
  await server.close();
}
if (problems.length > 0) fail(problems.join("\n✗ "));

async function walk({ send, evaluate }, url) {
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: !values.mouse,
  });
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `localStorage.setItem("herotactics-language", ${JSON.stringify(values.lang)})`,
  });
  await send("Page.navigate", { url });
  const within = async (expression, step) => {
    const end = Date.now() + Number(values.wait) * 1000;
    while (!(await evaluate(expression).catch(() => false))) {
      if (Date.now() > end) throw new Error(`"${step}" is not there. On top: ${await topText(evaluate)}`);
      await sleep(100);
    }
  };
  await within(
    `Boolean(document.querySelector("#app > *") && !document.querySelector("#app[aria-busy]"))`,
    "page",
  );
  for (const step of steps) {
    if (step.startsWith("~")) await sleep(Number(step.slice(1)));
    else if (step === "!") console.log(await topText(evaluate));
    else if (step.startsWith("=")) {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      mkdirSync(join(repoRoot, "tmp"), { recursive: true });
      writeFileSync(join(repoRoot, "tmp", `${step.slice(1)}.png`), Buffer.from(data, "base64"));
    } else if (step.startsWith("@")) {
      const { root } = await send("DOM.getDocument");
      const { nodeId } = await send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: "input[type=file]",
      });
      await send("DOM.setFileInputFiles", { nodeId, files: [resolve(step.slice(1))] });
    } else if (step.startsWith("*")) {
      const [x, y, ...goal] = step.slice(1).split(",").map(Number);
      const [toX, toY] = goal.length === 2 ? goal : [x, y];
      const touch = (type, ...touchPoints) => send("Input.dispatchTouchEvent", { type, touchPoints });
      await touch("touchStart", { x, y });
      for (let part = 1; part <= 8 && goal.length === 2; part++) {
        await touch("touchMove", { x: x + ((toX - x) * part) / 8, y: y + ((toY - y) * part) / 8 });
        await sleep(30);
      }
      await touch("touchEnd");
      await sleep(200);
    } else if (step.startsWith("+")) {
      const [, name, value] = step.match(/^\+(\w+)=(.*)$/s);
      await evaluate(
        `localStorage.setItem("herotactics-${name}", ${JSON.stringify(value)}), location.reload()`,
      );
      await sleep(300);
    } else if (step.startsWith("^")) {
      await pressKey(send, step.slice(1));
      await sleep(150);
    } else if (step.startsWith("?")) {
      await within(`${TOP}.innerText.includes(${JSON.stringify(step.slice(1))})`, step);
    } else {
      await within(press(step), step);
      await sleep(300);
    }
    if (step !== "!") console.log(`✓ ${step}`);
  }
}

// Enter and Space only press a button if they come with their character
async function pressKey(send, key) {
  const codes = {
    Tab: 9,
    Enter: 13,
    Escape: 27,
    " ": 32,
    ArrowLeft: 37,
    ArrowUp: 38,
    ArrowRight: 39,
    ArrowDown: 40,
  };
  const text = key === "Enter" ? "\r" : key.length === 1 ? key : undefined;
  const event = { key, text, windowsVirtualKeyCode: codes[key] ?? key.toUpperCase().charCodeAt(0) };
  await send("Input.dispatchKeyEvent", { ...event, type: text ? "keyDown" : "rawKeyDown" });
  await send("Input.dispatchKeyEvent", { ...event, type: "keyUp" });
}

async function topText(evaluate) {
  const text = await evaluate(`${TOP}.innerText`).catch(() => "nothing");
  return text.replace(/\s*\n\s*/g, " | ").slice(0, 900);
}
