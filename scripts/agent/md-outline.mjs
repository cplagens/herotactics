#!/usr/bin/env node
// md-outline – headings of a Markdown file with line numbers, so you read only the part you need.
//
// Usage:   node scripts/agent/md-outline.mjs <file.md> [--depth 3]
// Example: node scripts/agent/md-outline.mjs docs/ARCHITECTURE.md --depth 2
// Then:    node scripts/agent/md-section.mjs <file.md> "<heading start>"  (or Read with offset/limit)
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fail, helpFrom } from "../lib/cli.mjs";
import { outline } from "../lib/md.mjs";

helpFrom(import.meta.url);
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { depth: { type: "string", default: "3" } },
});
if (!positionals[0]) fail("file missing – example: node scripts/agent/md-outline.mjs docs/ARCHITECTURE.md");
const lines = readFileSync(positionals[0], "utf8");
for (const h of outline(lines).filter((h) => h.level <= Number(values.depth))) {
  console.log(`${String(h.line).padStart(5)} ${"#".repeat(h.level)} ${h.text}`);
}
