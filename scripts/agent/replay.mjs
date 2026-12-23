#!/usr/bin/env node
// replay – plays a saved game again, from the last morning to the moment of the save: the first command the rules
// refuse, or the first difference to the state in the file. For bug reports: every exported save is a replay file.
//
// Usage:   npm run replay -- <file> [--from save.json] [--events]
//          --events  one line per command with the events it causes
//          --from    writes a save of the state before the replay to this file, for a fixture or for trying it out
// Output:  day, factions and number of commands, then ✓ or the first difference and exit code 1
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { readSave, toSave } from "../../src/core/save.ts";
import { fail, helpFrom } from "../lib/cli.mjs";
import { firstDifference, playReplay } from "../lib/replay.mjs";
import { fixturesRoot, packDirs, readPack, storiesRoot } from "../lib/stories.mjs";

helpFrom(import.meta.url);
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { from: { type: "string" }, events: { type: "boolean" } },
  });
  const [file] = positionals;
  if (!file) throw new Error("Which file? Export one under “Saved games”");
  await run(file, values);
} catch (error) {
  fail(error.message);
}

async function run(file, { from, events }) {
  const value = JSON.parse(readFileSync(file, "utf8"));
  const rules = await packOf(value.story);
  const read = readSave(rules, value);
  if (!read.ok) throw new Error(`Cannot read ${file}: ${read.reason}`);
  const { state, replay } = read.save;
  if (!replay) throw new Error("The save comes from an older version and has no replay any more");
  const day = replay.from.world?.day ?? "–";
  console.log(`${value.story} ${value.storyVersion}, day ${day}, ${replay.commands.length} commands`);
  if (from) writeFileSync(from, `${JSON.stringify(toSave(rules, replay.from, null))}\n`);
  const played = playReplay(rules, replay);
  if (events) for (const line of played.lines) console.log(line);
  if (played.refused) throw new Error(played.refused);
  const difference = firstDifference(state, played.state);
  if (difference) throw new Error(`Different at ${difference}`);
  console.log("✓ leads to the same state");
}

async function packOf(id) {
  for (const dir of [...packDirs(storiesRoot), ...packDirs(fixturesRoot)]) {
    const pack = await readPack(dir);
    if (pack.id === id) return pack;
  }
  throw new Error(`There is no story "${id}"`);
}
