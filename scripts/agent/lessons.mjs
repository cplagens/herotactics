#!/usr/bin/env node
// lessons – AI against AI in the practice battles of a story: can each be won, and does what it teaches happen?
//
// Usage:   npm run lessons -- [--story arena] [--games 20] [--level easy] [--player hard] [--only hill,hook]
//          --level of the enemy (a lesson begins with "easy"), --player: how well the learner plays
// Output:  one line per lesson: won, rounds, and how often each telling event happens in a battle
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { apply } from "../../src/core/apply.ts";
import { battleGame } from "../../src/core/battle/fromStory.ts";
import { findSquad } from "../../src/core/battle/state.ts";
import { fail, helpFrom } from "../lib/cli.mjs";
import { readPack, storiesRoot } from "../lib/stories.mjs";

const MAX_ROUNDS = 30;
/** Moves, blows and turns are in every battle. */
const USUAL =
  /^(?:turnStarted|roundStarted|squadMoved|squadHit|squadRouted|squadDefended|squadWaited|battleEnded)$/;

helpFrom(import.meta.url);
const { values } = parseArgs({
  options: {
    story: { type: "string", default: "arena" },
    games: { type: "string", default: "20" },
    level: { type: "string", default: "easy" },
    player: { type: "string", default: "hard" },
    only: { type: "string" },
  },
});
if (!SKILLS[values.level] || !SKILLS[values.player]) fail(`Levels are ${Object.keys(SKILLS).join(", ")}`);
const rules = await readPack(join(storiesRoot, values.story));
const only = values.only?.split(",");
const lessons = rules.battles.filter(({ id, practice }) => practice && (!only || only.includes(id)));
if (lessons.length === 0) fail("No such lesson");
const games = Number(values.games);
for (const def of lessons) {
  let [won, rounds] = [0, 0];
  const seen = {};
  for (let seed = 1; seed <= games; seed++) {
    let game = battleGame(rules, def, { controllers: {}, difficulty: "normal", seed });
    while (!game.battle.winner && game.battle.round <= MAX_ROUNDS) {
      const { side } = findSquad(game.battle, game.battle.active);
      const skill = SKILLS[side === "attacker" ? values.player : values.level];
      const result = apply(rules, game, chooseBattleCommand(rules, game.battle, skill, game.random));
      if (!result.ok) throw new Error(result.reason);
      game = result.state;
      for (const { type } of result.events) if (!USUAL.test(type)) seen[type] = (seen[type] ?? 0) + 1;
    }
    if (game.battle.winner === "attacker") won++;
    rounds += game.battle.round;
  }
  const events = Object.entries(seen).map(([type, count]) => `${type} ${(count / games).toFixed(1)}`);
  console.log(
    `${def.id.padEnd(8)} ${won}/${games}  ${(rounds / games).toFixed(1)} rounds  ${events.join(", ")}`,
  );
}
