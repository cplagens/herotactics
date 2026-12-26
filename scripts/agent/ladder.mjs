#!/usr/bin/env node
// ladder – AI against AI in the battles of a ladder: is each one winnable, how long does it take, how long does the AI think?
//
// Usage:   npm run ladder -- [--story arena] [--games 1] [--level normal] [--player hard] [--faction orcs] [--steps 1,12] [--division 1] [--seconds 50] [--seed 1] [--veteran] [--habit mixed] [--dare 0] [--talent brawn] [--merge] [--gear] [--count squadHealed] [--wagers] [--way] [--order 0] [--law frost] [--plan storm] [--place starfall] [--boards]
//          --games    of each battle with each faction. The army is what somebody would have who won all battles before
//          --division  battles of this one, from 1, by somebody who has won everything before. 0 = the ladder itself
//          --level    of the enemy, as chosen by a player; --player: how well the other side plays
//          --veteran  all units are unlocked from the start, otherwise as in the first tournament
//          --habit    what the purse goes to first: many (new squads), few (squads that rise), mixed (in turn)
//          --dare     position of the challenge that is always chosen; --talent: the one that is always chosen
//          --merge    two become one as soon as the army is full
//          --gear     part of the purse goes into equipment
//          --count    types of events, how often each happens in a battle
//          --wagers   how often each wager that is possible is won by somebody who does not try
//          --way      always take the other way, where there is one
//          --order    position of the order that is brought along where there is a choice
//          --law      only this law in every division, by its id
//          --plan     the enemies always come with this plan, by its id
//          --place    every battle at this place, by the id of its board
//          --boards   only show the boards as text, nothing is played: . ground, ^ hill, ~ slow, = slippery, + heals, % gives way, @ gate, > current, o circle, x closed, a d squads, capitals obstacles
//          --seconds  no new battles after this time; the output says how many are missing
// Example: npm run ladder -- --steps 12 --faction dwarves
// Output:  one line per battle: won, rounds, the longest, squads left, slowest command; one line per faction
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, workerData } from "node:worker_threads";
import { stepOf } from "../../src/core/ladder.ts";
import { ladderBattle } from "../../src/core/ladderBattle.ts";
import { fail, helpFrom } from "../lib/cli.mjs";
import { armyAt, boardText, HABITS, ladderJobs, ladderText, playStep } from "../lib/ladder-sim.mjs";
import { readPack, storiesRoot } from "../lib/stories.mjs";
import { inThreads, workOn } from "../lib/threads.mjs";

if (isMainThread) {
  helpFrom(import.meta.url);
  await main().catch((error) => fail(error.message));
} else {
  const { dir, jobs, options, until } = workerData;
  const rules = atPlace(withPlan(underLaw(await readPack(dir), options.law), options.plan), options.place);
  workOn((index) =>
    Date.now() > until ? null : playStep(rules, rules.ladders[0], { ...options, ...jobs[index] }),
  );
}

function underLaw(rules, id) {
  if (id === undefined) return rules;
  const [first, ...others] = rules.ladders ?? [];
  const laws = first?.laws?.filter((law) => law.id === id) ?? [];
  if (laws.length === 0) throw new Error(`Unknown law "${id}"`);
  return { ...rules, ladders: [{ ...first, laws }, ...others] };
}

function withPlan(rules, id) {
  if (id === undefined) return rules;
  const [first, ...others] = rules.ladders ?? [];
  const kinds = first?.doctrines?.kinds.filter((plan) => plan.id === id) ?? [];
  if (kinds.length === 0) throw new Error(`Unknown plan "${id}"`);
  return { ...rules, ladders: [{ ...first, doctrines: { from: 1, chance: 100, kinds } }, ...others] };
}

function atPlace(rules, id) {
  if (id === undefined) return rules;
  if (!rules.boards?.some((board) => board.id === id)) throw new Error(`Unknown place "${id}"`);
  const [first, ...others] = rules.ladders ?? [];
  const there = (steps) => steps.map(({ others: _, ...step }) => ({ ...step, map: id }));
  const division = first.division && { ...first.division, steps: there(first.division.steps) };
  return { ...rules, ladders: [{ ...first, steps: there(first.steps), division }, ...others] };
}

async function main() {
  const { values } = parseArgs({
    options: {
      story: { type: "string", default: "arena" },
      games: { type: "string", default: "1" },
      level: { type: "string", default: "normal" },
      player: { type: "string", default: "hard" },
      faction: { type: "string" },
      steps: { type: "string" },
      division: { type: "string", default: "0" },
      seconds: { type: "string", default: "50" },
      seed: { type: "string", default: "1" },
      veteran: { type: "boolean", default: false },
      habit: { type: "string", default: "mixed" },
      dare: { type: "string", default: "0" },
      talent: { type: "string" },
      merge: { type: "boolean", default: false },
      gear: { type: "boolean", default: false },
      count: { type: "string" },
      wagers: { type: "boolean", default: false },
      way: { type: "boolean", default: false },
      order: { type: "string", default: "0" },
      law: { type: "string" },
      plan: { type: "string" },
      place: { type: "string" },
      boards: { type: "boolean", default: false },
    },
  });
  const dir = join(storiesRoot, values.story);
  const rules = atPlace(withPlan(underLaw(await readPack(dir), values.law), values.plan), values.place);
  const { ladders = [] } = rules;
  if (!ladders[0]) throw new Error(`${values.story} has no ladder`);
  if (!HABITS.includes(values.habit)) throw new Error(`Unknown habit "${values.habit}"`);
  if (!ladders[0].challenges[values.dare]) throw new Error(`There is no challenge ${values.dare}`);
  const jobs = ladderJobs(ladders[0], {
    division: Number(values.division),
    factions: values.faction?.split(","),
    steps: values.steps?.split(",").map((step) => Number(step) - 1),
    games: Number(values.games),
    seed: Number(values.seed),
  });
  const data = {
    ...{ dir, jobs, until: Date.now() + Number(values.seconds) * 1000 },
    options: {
      ...{ level: values.level, player: values.player, veteran: values.veteran },
      ...{
        habit: values.habit,
        dare: Number(values.dare),
        talent: values.talent,
        merging: values.merge,
        gearing: values.gear,
        way: values.way,
        order: Number(values.order),
        law: values.law,
        plan: values.plan,
        place: values.place,
      },
    },
  };
  if (values.boards) {
    for (const { faction, step, seed, division } of jobs.toSorted((a, b) => a.step - b.step)) {
      const army = armyAt(rules, ladders[0], { ...data.options, faction, step, seed, division });
      const { battle } = ladderBattle(rules, ladders[0], army);
      console.log(
        `battle ${step + 1}, ${stepOf(ladders[0], army).map}, seed ${seed}\n${boardText(rules, battle)}\n`,
      );
    }
    return;
  }
  const results = await inThreads(import.meta.url, data, jobs.length, availableParallelism() - 2);
  console.log(ladderText(results, values.count?.split(","), values.wagers));
}
