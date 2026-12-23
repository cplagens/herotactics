#!/usr/bin/env node
// world – whole games on a world map, AI against AI: does every game go on, and who gets how far. After every change of
// the world AI or of world values.
//
// Usage:   npm run world -- [--story great-ebb] [--world three-fords] [--games 8] [--days 30] [--seed 1] [--level normal] [--log]
//          --seed  the first one, each game takes the next. The same seed always gives the same game
//          --log   one game, with every command and the reason for it
// Example: npm run world -- --days 10 --log
// Output:  one line per game and faction still in it, then how many games have ended and who has won
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, workerData } from "node:worker_threads";
import { fail, helpFrom } from "../lib/cli.mjs";
import { fixturesRoot, packDirs, readPack, storiesRoot } from "../lib/stories.mjs";
import { inThreads, workOn } from "../lib/threads.mjs";
import { playWorldGame, worldText } from "../lib/world-sim.mjs";

if (isMainThread) {
  helpFrom(import.meta.url);
  await main().catch((error) => fail(error.message));
} else {
  const { dir, world, options } = workerData;
  const rules = await readPack(dir);
  workOn((index) => {
    const { state: _, ...result } = playWorldGame(rules, world, { ...options, seed: options.seed + index });
    return result;
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      story: { type: "string", default: "great-ebb" },
      world: { type: "string" },
      games: { type: "string", default: "8" },
      days: { type: "string", default: "30" },
      seed: { type: "string", default: "1" },
      level: { type: "string", default: "normal" },
      log: { type: "boolean", default: false },
    },
  });
  const dirs = [...packDirs(storiesRoot), ...packDirs(fixturesRoot)];
  const dir = dirs.find((candidate) => candidate === join(candidate, "..", values.story));
  if (!dir) throw new Error(`no story "${values.story}"`);
  const world = values.world ?? (await readPack(dir)).worlds[0]?.id;
  const { level, log } = values;
  const options = { days: Number(values.days), seed: Number(values.seed), level, log };
  const games = log ? 1 : Number(values.games);
  const results = await inThreads(import.meta.url, { dir, world, options }, games);
  console.log(worldText(results, options));
}
