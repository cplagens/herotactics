#!/usr/bin/env node
import { availableParallelism } from "node:os";
// sim – AI against AI in bulk: win rates, length, damage per unit. Before and after every change of values or AI.
//
// Usage:   npm run sim -- [--story great-ebb] [--battles 80] [--squads 4] [--seed 1] [--budget normal] [--versus hard] [--map shoals] [--luck 0]
//          --squads  per side, drawn at random from the units of the faction; plus a hero if both sides have one
//          --seed    other armies and places. The same seed always gives the same result
//          --budget  a level (easy, normal, hard, hardest), or rated states per command without mistakes
//          --versus  the same for the opponent, to compare two AIs. Then use a number of battles divisible by 4
//          --map     only this one, for values that matter on one kind of ground: same accuracy, half the time
//          --set     another value for this run, more than once if needed: --set league.whaler.attack=10,
//                    --set shallows.moveCost=2
//          --luck    percent by which a hit can differ, to compare; default is what the game uses
//          --practice  instead: the practice battles of the story, played rashly and well, each --battles times
// Example: npm run sim -- --battles 40
// Output:  win rates (goal 45–55 %), rounds (goal 5–8), one line per unit
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { fail, helpFrom } from "../lib/cli.mjs";
import { playPractice, playSim, practiceJobs, practiceText, simText, withValues } from "../lib/sim.mjs";
import { fixturesRoot, packDirs, readPack, storiesRoot } from "../lib/stories.mjs";

if (isMainThread) {
  helpFrom(import.meta.url);
  await main().catch((error) => fail(error.message));
} else {
  const { dir, set, options, jobs, next } = workerData;
  const rules = withValues(await readPack(dir), set);
  const play = (index) => {
    if (!jobs) return playSim(rules, { ...options, index });
    const job = jobs[index];
    return playPractice(
      rules,
      rules.battles.find(({ id }) => id === job.id),
      job,
    );
  };
  const total = jobs?.length ?? options.battles;
  // Each takes the next one when it is done: with fixed shares, everyone would wait for the slowest core
  for (let index = Atomics.add(next, 0, 1); index < total; index = Atomics.add(next, 0, 1)) {
    parentPort.postMessage({ index, result: play(index) });
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      story: { type: "string", default: "great-ebb" },
      battles: { type: "string", default: "80" },
      squads: { type: "string", default: "4" },
      seed: { type: "string", default: "1" },
      budget: { type: "string", default: "normal" },
      versus: { type: "string" },
      map: { type: "string" },
      luck: { type: "string" },
      set: { type: "string", multiple: true, default: [] },
      practice: { type: "boolean" },
    },
  });
  const options = {};
  for (const name of ["battles", "squads", "seed", "budget", "versus"]) {
    if (values[name] === undefined) continue;
    if (Object.hasOwn(SKILLS, values[name]) && (name === "budget" || name === "versus")) {
      options[name] = values[name];
      continue;
    }
    options[name] = Number(values[name]);
    if (!Number.isInteger(options[name]) || options[name] < 1)
      throw new Error(`--${name} needs a whole number from 1`);
  }
  if (values.map) options.map = values.map;
  if (values.luck !== undefined) {
    options.luck = Number(values.luck);
    if (!/^\d{1,2}$/.test(values.luck)) throw new Error("--luck needs a percentage from 0 to 99");
  }
  const dirs = [...packDirs(storiesRoot), ...packDirs(fixturesRoot)];
  const dir = dirs.find((candidate) => candidate === join(candidate, "..", values.story));
  if (!dir) throw new Error(`no story "${values.story}"`);

  const rules = withValues(await readPack(dir), values.set);
  const jobs = values.practice ? practiceJobs(rules, options) : null;
  const results = [];
  const next = new Int32Array(new SharedArrayBuffer(4));
  const threads = Math.min(availableParallelism(), jobs?.length ?? options.battles);
  await Promise.all(
    Array.from(
      { length: threads },
      () =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { dir, set: values.set, options, jobs, next },
          });
          worker.on("message", ({ index, result }) => {
            results[index] = result;
          });
          worker.on("error", reject);
          worker.on("exit", resolve);
        }),
    ),
  );
  console.log(jobs ? practiceText(jobs, results) : simText(rules, results, options));
}
