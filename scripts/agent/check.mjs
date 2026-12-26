#!/usr/bin/env node
// check – everything of `npm run check`, but the parts that do not need each other run at the same time. Prints only what
// went wrong, and one line for each part.
//
// Usage:   node scripts/agent/check.mjs
import { spawn } from "node:child_process";
import { helpFrom, repoRoot } from "../lib/cli.mjs";

helpFrom(import.meta.url);
const PARTS = {
  "types app": "npx tsc",
  "types rules": "npx tsc -p tsconfig.rules.json",
  "types tests": "npx tsc -p test",
  lint: "npm run -s lint",
  stories: "npm run -s stories",
  test: "npm test -s",
  "build and size": "npm run -s build && npm run -s size",
};
const run = ([name, command]) =>
  new Promise((done) => {
    const start = performance.now();
    const child = spawn(command, { cwd: repoRoot, shell: true, stdio: ["ignore", "pipe", "pipe"] });
    let said = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (text) => (said += text));
    child.on("close", (code) => {
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      console.log(`${code === 0 ? "✓" : "✗"} ${name} (${seconds} s)`);
      if (code !== 0) console.log(said);
      // Tight, so somebody has to see it
      else if (name.startsWith("build")) console.log(said.match(/✓ code.*/)?.[0] ?? "");
      done(code === 0);
    });
  });
const results = await Promise.all(Object.entries(PARTS).map(run));
if (results.includes(false)) process.exit(1);
