#!/usr/bin/env node
// onslaught – AI against AI in the onslaught of a ladder: how far does the army one begins with get, how long does it take?
//
// Usage:   npm run onslaught -- [--story arena] [--games 4] [--player hard] [--faction orcs] [--seconds 50] [--seed 1]
//          --games    with each faction
//          --player   how well the side of the player plays
//          --seconds  no new battles after this time; the output says how many are missing
// Example: npm run onslaught -- --games 2 --faction dwarves
// Output:  one line per faction: waves reached, battles won, rounds, commands of the player, slowest command
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, workerData } from "node:worker_threads";
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { apply } from "../../src/core/apply.ts";
import { findSquad } from "../../src/core/battle/state.ts";
import { onslaughtBattle, onslaughtResult } from "../../src/core/ladderOnslaught.ts";
import { fail, helpFrom } from "../lib/cli.mjs";
import { readPack, storiesRoot } from "../lib/stories.mjs";
import { inThreads, workOn } from "../lib/threads.mjs";

const MAX_ROUNDS = 120;

if (isMainThread) {
  helpFrom(import.meta.url);
  await main().catch((error) => fail(error.message));
} else {
  const { dir, jobs, player, until } = workerData;
  const rules = await readPack(dir);
  workOn((index) => (Date.now() > until ? null : play(rules, jobs[index], player)));
}

function play(rules, { faction, seed }, player) {
  const [def] = rules.ladders;
  let game = onslaughtBattle(rules, def, { own: faction, army: def.custom.squads }, seed);
  let [commands, slowest] = [0, 0];
  while (!game.battle.winner && game.battle.round <= MAX_ROUNDS) {
    const own = findSquad(game.battle, game.battle.active).side === "attacker";
    if (own) commands++;
    const before = performance.now();
    const skill = own ? player : game.difficulty.battle;
    const command = chooseBattleCommand(rules, game.battle, SKILLS[skill], game.random);
    slowest = Math.max(slowest, performance.now() - before);
    const result = apply(rules, game, command);
    if (!result.ok) throw new Error(`${command.type}: ${result.reason}`);
    game = result.state;
  }
  return { ...onslaughtResult(game.battle), rounds: game.battle.round, commands, slowest };
}

async function main() {
  const { values } = parseArgs({
    options: {
      story: { type: "string", default: "arena" },
      games: { type: "string", default: "4" },
      player: { type: "string", default: "hard" },
      faction: { type: "string" },
      seconds: { type: "string", default: "50" },
      seed: { type: "string", default: "1" },
    },
  });
  const dir = join(storiesRoot, values.story);
  const [def] = (await readPack(dir)).ladders ?? [];
  if (!def?.onslaught) throw new Error(`${values.story} has no onslaught`);
  if (!SKILLS[values.player]) throw new Error(`Unknown player "${values.player}"`);
  const factions = values.faction ? [values.faction] : Object.keys(def.armies);
  if (!factions.every((one) => def.armies[one])) throw new Error(`Unknown faction "${values.faction}"`);
  const jobs = Array.from({ length: Number(values.games) }, (_, game) => game).flatMap((game) =>
    factions.map((faction) => ({ faction, seed: Number(values.seed) + game })),
  );
  const until = Date.now() + Number(values.seconds) * 1000;
  const results = await inThreads(import.meta.url, { dir, jobs, player: values.player, until }, jobs.length);
  for (const faction of factions) {
    const own = results.filter((one, index) => one && jobs[index].faction === faction);
    const of = (key) => own.map((one) => one[key]);
    const mean = (key) => (of(key).reduce((sum, one) => sum + one, 0) / Math.max(1, own.length)).toFixed(0);
    console.log(
      `${faction.padEnd(12)} waves ${of("wave").join(" ")} · won ${of("won").filter(Boolean).length}/${own.length}` +
        ` · rounds ${mean("rounds")} · commands ${mean("commands")} · slowest ${Math.max(0, ...of("slowest")).toFixed(0)} ms`,
    );
  }
  const missing = results.filter((one) => !one).length;
  if (missing > 0) console.log(`${missing} of ${jobs.length} battles missing: no time left`);
}
