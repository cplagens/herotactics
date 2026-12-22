#!/usr/bin/env node
// md-section – prints ONE section of a Markdown file (heading up to the next heading of the same
// or a higher level). Matches the heading start first ("5.4"), then any part of it ("Design pack").
//
// Usage:   node scripts/agent/md-section.mjs <file.md> "<heading start or text>"
// Example: node scripts/agent/md-section.mjs docs/ARCHITECTURE.md "5.4"
// Output:  first line "<file>:<from>-<to>" (for a later Edit), then the section
import { readFileSync } from "node:fs";
import { fail, helpFrom } from "../lib/cli.mjs";
import { section } from "../lib/md.mjs";

helpFrom(import.meta.url);
const [file, ...query] = process.argv.slice(2);
if (!file || query.length === 0) fail('usage: node scripts/agent/md-section.mjs <file.md> "<heading>"');
const found = section(readFileSync(file, "utf8"), query.join(" "));
if (!found) fail(`no heading matches "${query.join(" ")}" – list them with md-outline.mjs`);
console.log(`${file}:${found.line}-${found.endLine}`);
console.log(found.body);
