#!/usr/bin/env node
// release-push – publishes the version in package.json: pushes main, then its tag (only the tag deploys), waits
// for the Pages workflow and until the live site reports the version. Exit code 1 if any of it is missing, so a
// half-done release cannot pass as done. Running it again is safe. Only with the maintainer's consent
// (skill release).
//
// Usage:   node scripts/agent/release-push.mjs [--dry-run] [--timeout <minutes>]
// Before:  CHANGELOG.md with "## <version>", commit, git tag v<version>; `gh auth login` once
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

helpFrom(import.meta.url);
const { values } = parseArgs({
  options: { "dry-run": { type: "boolean", default: false }, timeout: { type: "string", default: "15" } },
});
const minutes = Number(values.timeout);
if (!(minutes > 0)) fail("--timeout is a number of minutes");

const run = (command, ...args) =>
  execFileSync(command, args, {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
// Message instead of a stack trace
function need(message, command, ...args) {
  try {
    return run(command, ...args);
  } catch (error) {
    return fail(`${message}\n${error.stderr ?? error.message}`.trim());
  }
}

const { version, homepage } = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
const tag = `v${version}`;
if (run("git", "branch", "--show-current") !== "main") fail("not on main");
if (run("git", "status", "--porcelain")) fail("there are uncommitted changes");
const tagged = need(`tag ${tag} is missing: git tag ${tag}`, "git", "rev-parse", `${tag}^{commit}`);
if (tagged !== run("git", "rev-parse", "HEAD")) fail(`tag ${tag} is not on the last commit`);
const changelog = join(repoRoot, "CHANGELOG.md");
const heads = existsSync(changelog) ? readFileSync(changelog, "utf8").split("\n") : [];
if (!heads.some((line) => line === `## ${version}` || line.startsWith(`## ${version} `)))
  fail(`CHANGELOG.md has no section "## ${version}"`);
need("gh is not logged in: gh auth login", "gh", "auth", "status");
const source = need(
  "GitHub Pages is not switched on",
  "gh",
  "api",
  "repos/{owner}/{repo}/pages",
  "--jq",
  ".build_type",
);
if (source !== "workflow") fail("GitHub Pages: set the source to “GitHub Actions” (Settings → Pages)");

if (values["dry-run"]) {
  console.log(`✓ ready: would push main and ${tag}, then wait for ${homepage}`);
  process.exit(0);
}

need("push of main failed", "git", "push", "origin", "main");
need(`push of ${tag} failed`, "git", "push", "origin", tag);
console.log(`✓ main and ${tag} pushed`);

const deadline = Date.now() + minutes * 60_000;
async function waitFor(what, seconds, check) {
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await sleep(seconds * 1000);
  }
  return fail(`${what}: nothing after ${minutes} minutes`);
}

const deploy = await waitFor("Pages workflow", 10, () => {
  const list = need(
    "gh run list failed",
    "gh",
    "run",
    "list",
    "--workflow",
    "pages.yml",
    "--branch",
    tag,
    "--limit",
    "1",
    "--json",
    "databaseId,status,conclusion",
  );
  const [latest] = JSON.parse(list);
  return latest?.status === "completed" && latest;
});
if (deploy.conclusion !== "success")
  fail(`Pages workflow: ${deploy.conclusion}. gh run view ${deploy.databaseId} --log-failed`);
console.log("✓ deployed");

await waitFor(`${homepage} with version ${version}`, 10, async () => {
  try {
    const response = await fetch(`${homepage}version.json?${Date.now()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok && (await response.json()).version === version;
  } catch {
    return false;
  }
});
console.log(`✓ ${version} is live: ${homepage}`);
