// Shared CLI helpers for all scripts: --help from the header comment, errors, repo root.
// Arguments: use node:util parseArgs (built in) – no own parser.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Absolute path of the repository (this file lives in scripts/lib/)
export const repoRoot = fileURLToPath(new URL("../../", import.meta.url));

// With -h/--help: print the script's leading "//" comment block and exit.
// So the header comment is the only documentation to keep up to date.
export function helpFrom(metaUrl, argv = process.argv.slice(2)) {
  if (!argv.includes("-h") && !argv.includes("--help")) return;
  console.log(headerOf(readFileSync(fileURLToPath(metaUrl), "utf8")));
  process.exit(0);
}

export function headerOf(source) {
  const header = [];
  for (const line of source.split("\n")) {
    if (line.startsWith("#!")) continue;
    if (!line.startsWith("//")) break;
    header.push(line.replace(/^\/\/ ?/, ""));
  }
  return header.join("\n");
}

// Short error for humans and agents, exit code 1
export function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}
