// Plays the battles of a ladder with the AI on both sides, for `npm run ladder` and its test. Each battle stands on its
// own, so that all cores can share them.
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { apply } from "../../src/core/apply.ts";
import { findSquad } from "../../src/core/battle/state.ts";
import { hexKey, toOffset } from "../../src/core/hex.ts";
import {
  challengesOf,
  costOf,
  ladderBattle,
  recruit,
  recruitsOf,
  rewardOf,
  rise,
  risesOf,
  startLadder,
} from "../../src/core/ladder.ts";
import { terrainDef, unitDef } from "../../src/core/rules.ts";
import { canPay, sumOf } from "../../src/core/world/economy.ts";

const MAX_ROUNDS = 30;
// Of its battles a squad is still standing at the end, in percent: only then it learns
const STANDS = 70;

// Long battles first: otherwise one of them is left over at the end and all cores wait for it
export const ladderJobs = (def, { factions = Object.keys(def.armies), steps, games, seed }) =>
  Array.from({ length: games }, (_, game) => game).flatMap((game) =>
    (steps ?? def.steps.map((_, step) => step))
      .toSorted((a, b) => b - a)
      .flatMap((step) => factions.map((faction) => ({ faction, step, seed: seed + game }))),
  );

/** What somebody does first with a full purse: hire, let squads rise, or in turn. */
export const HABITS = ["mixed", "many", "few"];

/**
 * The army of somebody who has won everything so far. `veteran`: and has unlocked every unit in games before.
 * `dare`: which challenge they always choose. `talent`: which one they always choose, otherwise it differs.
 */
export function armyAt(
  rules,
  def,
  { faction, step, seed, level, veteran = false, habit = "mixed", dare = 0, talent },
) {
  let state = startLadder(def, { faction, difficulty: level, seed });
  for (let won = 0; ; won++) {
    // Not every battle has them all
    const offered = challengesOf(def, { ...state, won });
    const daring = (offered[dare] ?? offered[0]).id;
    state = spend(rules, def, { ...state, won }, { seed, veteran, habit, talent });
    if (won === step) return { ...state, fought: step, challenge: daring };
    const learned = Math.floor((def.experience.victory * STANDS) / 100);
    const squads = state.squads.map((squad) => ({
      ...squad,
      experience: unitDef(rules, squad.unit).evolves ? squad.experience + learned : 0,
    }));
    state = { ...state, squads, purse: sumOf(state.purse, rewardOf(def, state, daring)) };
  }
}

/** A unit and everything it can become. */
function formsOf(rules, first) {
  const forms = new Set([first]);
  for (const unit of forms) for (const to of unitDef(rules, unit).evolves?.to ?? []) forms.add(to);
  return forms;
}

function spend(rules, def, before, { seed, veteran, habit, talent }) {
  let state = before;
  // Somebody in the first tournament has won only what came before in it
  const victories = veteran ? Number.POSITIVE_INFINITY : state.won;
  const roles = def.armies[before.faction];
  // The same number would give every faction the same army
  const shift = seed + Object.keys(def.armies).indexOf(before.faction);
  const roleOf = (unit) => roles.findIndex((first) => formsOf(rules, first).has(unit));
  const affordable = (unit) => canPay(state.purse, costOf(rules, unit));
  const hire = (turn) => {
    const offers = recruitsOf(def, state, victories).filter(affordable);
    if (offers.length === 0) return false;
    // Whoever thinks about it takes what the army has least of
    const has = (offer) => state.squads.filter(({ unit }) => roleOf(unit) === roles.indexOf(offer)).length;
    const least = Math.min(...offers.map(has));
    const missing = offers.filter((offer) => has(offer) === least);
    state = recruit(rules, def, state, missing[(shift + turn) % missing.length], victories);
    return true;
  };
  const promote = (turn) => {
    for (const squad of state.squads) {
      const forms = risesOf(rules, squad);
      const form =
        talent === undefined
          ? forms[(shift + turn) % forms.length]
          : (forms.find((unit) => unitDef(rules, unit).talent === talent) ?? forms[0]);
      if (!form || !affordable(form)) continue;
      state = rise(rules, state, squad.id, form);
      return true;
    }
    return false;
  };
  for (let turn = state.won; ; turn++) {
    const hiresFirst = habit === "many" || (habit === "mixed" && turn % 2 === 0);
    const done = hiresFirst ? hire(turn) || promote(turn) : promote(turn) || hire(turn);
    if (!done) return state;
  }
}

export function playStep(rules, def, { player, ...options }) {
  const { faction, step, level } = options;
  let game = ladderBattle(rules, def, armyAt(rules, def, options));
  let slowest = 0;
  while (!game.battle.winner && game.battle.round <= MAX_ROUNDS) {
    const { battle } = game;
    const { side } = findSquad(battle, battle.active);
    const skill = SKILLS[side === "attacker" ? player : level];
    const before = performance.now();
    const command = chooseBattleCommand(rules, battle, skill, game.random);
    slowest = Math.max(slowest, performance.now() - before);
    const result = apply(rules, game, command);
    if (!result.ok) throw new Error(`${command.type}: ${result.reason}`);
    game = result.state;
  }
  const { winner, round, squads } = game.battle;
  const left = squads.filter(({ side, health }) => side === "attacker" && health > 0).length;
  return { faction, step, won: winner === "attacker", round, left, slowest };
}

/** One sign for each hex: `.` ground, `a` and `d` squads, `~` slow, `x` closed, capitals obstacles. */
export function boardText(rules, { board, obstacles, squads }) {
  const fields = Object.entries(board);
  const ground = ({ moveCost }) => (moveCost === null ? "x" : moveCost > 1 ? "~" : ".");
  const sides = new Map(squads.map(({ hex, side }) => [hexKey(hex), side[0]]));
  const rows = [];
  for (const [key, { hex, terrain }] of fields) {
    const { column, row } = toOffset(hex);
    rows[row] ??= [];
    rows[row][column] =
      sides.get(key) ?? obstacles[key]?.[0].toUpperCase() ?? ground(terrainDef(rules, terrain));
  }
  return rows.map((signs, row) => `${row % 2 ? " " : ""}${signs.join(" ")}`).join("\n");
}

export function ladderText(results) {
  const played = results.filter(Boolean);
  const mean = (values) => (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1);
  const lines = ["battle   won  rounds  left  slowest command"];
  for (const step of [...new Set(played.map((one) => one.step))].sort((a, b) => a - b)) {
    const rows = played.filter((one) => one.step === step);
    lines.push(
      [
        String(step + 1).padEnd(6),
        `${rows.filter(({ won }) => won).length}/${rows.length}`.padStart(4),
        mean(rows.map(({ round }) => round)).padStart(6),
        mean(rows.map(({ left }) => left)).padStart(4),
        `${Math.round(Math.max(...rows.map(({ slowest }) => slowest)))} ms`.padStart(8),
      ].join("  "),
    );
  }
  for (const faction of new Set(played.map((one) => one.faction))) {
    const own = played.filter((one) => one.faction === faction);
    lines.push(`${faction}: ${own.filter(({ won }) => won).length} of ${own.length}`);
  }
  lines.push(`all: ${played.filter(({ won }) => won).length} of ${played.length}`);
  const missing = results.length - played.length;
  if (missing > 0) lines.push(`${missing} battles not played for lack of time`);
  return lines.join("\n");
}
