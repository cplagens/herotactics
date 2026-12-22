#!/usr/bin/env node
// check-size – size budgets of ARCHITECTURE §12 on dist/, limits in lib/size.mjs. Exit code 1 if one is exceeded.
//
// Usage:   npm run size   (after npm run build)
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";
import { checkBudgets } from "../lib/size.mjs";
import { listFiles } from "../lib/sw.mjs";

helpFrom(import.meta.url);
const dist = join(repoRoot, "dist");
if (!existsSync(dist)) fail("dist/ is missing: npm run build");
const results = checkBudgets(
  listFiles(dist).map((path) => {
    const content = readFileSync(join(dist, path));
    return { path, bytes: content.length, gzip: gzipSync(content).length };
  }),
);
const kb = (bytes) => `${Math.ceil(bytes / 1024)} KB`;
for (const { name, size, limit, ok } of results)
  console.log(`${ok ? "✓" : "✗"} ${name}: ${kb(size)} of ${kb(limit)}`);
if (results.some(({ ok }) => !ok)) fail("over budget (ARCHITECTURE §12)");
