#!/usr/bin/env node
// context – everything a fresh session needs, in ONE call: docs/STATUS.md and the git state
// (branch, changes, last commits). History lives in git, not in session logs.
//
// Usage:   node scripts/agent/context.mjs [--commits 5]
// Used by: AGENTS.md "Every session", skill session-start
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { helpFrom, repoRoot } from "../lib/cli.mjs";

helpFrom(import.meta.url);
const { values } = parseArgs({ options: { commits: { type: "string", default: "5" } } });

const git = (...args) => {
  try {
    return execFileSync("git", args, {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trimEnd();
  } catch {
    return "(git not available)";
  }
};

const statusFile = join(repoRoot, "docs/STATUS.md");
console.log(
  existsSync(statusFile) ? readFileSync(statusFile, "utf8").trimEnd() : "(missing: docs/STATUS.md)",
);
console.log("\n--- Git ---");
const changes = git("status", "--short", "--branch").split("\n");
console.log(changes.slice(0, 15).join("\n") + (changes.length > 15 ? `\n… ${changes.length - 15} more` : ""));
console.log(git("log", "--oneline", `-${Number(values.commits) || 5}`));
