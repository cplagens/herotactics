#!/usr/bin/env node
// battle-text – a battle from test/fixtures/battles.ts as ASCII board, order and events. Replaces most screenshots.
//
// Usage:   npm run battle -- [<fixture>] [--turns 3] [--do "2,2 d1 end" | --ai]
//          no fixture: lists them
//          --turns  stop after this many turns
//          --do     these steps instead of those of the fixture, always for the active squad:
//                   "column,row" = move there, "d1" = attack d1, "end" = end the turn,
//                   "pull@3,2" = use an ability on column 3, row 2
//          --ai     the AI plays both sides, 10 turns without --turns; prints its steps for --do as well
// Example: npm run battle -- duel --turns 3
// Output:  board before, one line per event, board after. Illegal step: the reason and exit code 1
import { parseArgs } from "node:util";
import { battles } from "../../test/fixtures/battles.ts";
import { aiSteps, battleText, runSteps } from "../lib/battle-text.mjs";
import { fail, helpFrom } from "../lib/cli.mjs";

helpFrom(import.meta.url);
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { turns: { type: "string" }, do: { type: "string" }, ai: { type: "boolean" } },
  });
  const [name] = positionals;
  if (!name) {
    console.log(`Fixtures: ${Object.keys(battles).join(", ")}`);
  } else {
    show(name, values);
  }
} catch (error) {
  fail(error.message);
}

function show(name, values) {
  if (!Object.hasOwn(battles, name)) {
    throw new Error(`no fixture "${name}" – there are: ${Object.keys(battles).join(", ")}`);
  }
  const turns = values.turns === undefined ? Infinity : Number(values.turns);
  if (turns !== Infinity && !(Number.isInteger(turns) && turns >= 0)) {
    throw new Error("--turns needs a whole number");
  }
  const { rules, state, steps } = battles[name];
  const chosen = values.ai ? aiSteps(rules, state, values.turns ? turns : 10) : values.do;
  const run = runSteps(rules, state, chosen ?? steps, turns);
  if (values.ai) console.log(`--do "${chosen}"\n`);
  console.log(battleText(rules, state.battle));
  if (run.lines.length > 0) {
    console.log(`\n${run.lines.join("\n")}\n`);
    console.log(battleText(rules, run.state.battle));
  }
}
