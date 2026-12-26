// Plays the battles of a ladder with the AI on both sides, for `npm run ladder` and its test. Each battle stands on its
// own, so that all cores can share them.
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { apply } from "../../src/core/apply.ts";
import { findSquad } from "../../src/core/battle/state.ts";
import { hexKey, toOffset } from "../../src/core/hex.ts";
import {
  canTrain,
  costOf,
  neededBy,
  nextDivision,
  recruit,
  recruitsOf,
  rewardOf,
  rise,
  risesOf,
  startLadder,
  stepOf,
  stepsOf,
  train,
} from "../../src/core/ladder.ts";
import { achievedIn, fulfils } from "../../src/core/ladderBadges.ts";
import { challengesOf, ladderBattle, takeWay } from "../../src/core/ladderBattle.ts";
import { tally } from "../../src/core/ladderDeeds.ts";
import { buy, canCarry, give, waresOf } from "../../src/core/ladderGear.ts";
import { merge, mergedForms, mergersOf } from "../../src/core/ladderMerge.ts";
import { orderChoice, takeOrder } from "../../src/core/ladderOrders.ts";
import { wagersOf } from "../../src/core/ladderWager.ts";
import { otherWay } from "../../src/core/ladderWays.ts";
import { terrainDef, unitDef } from "../../src/core/rules.ts";
import { canPay, sumOf } from "../../src/core/world/economy.ts";

const MAX_ROUNDS = 30;
// Of its battles a squad is still standing at the end, in percent: only then it learns
const STANDS = 70;

// Long battles first: otherwise one of them is left over at the end and all cores wait for it
// `division`: battles of this one instead of the ladder itself
export const ladderJobs = (def, { division = 0, factions = Object.keys(def.armies), steps, games, seed }) =>
  Array.from({ length: games }, (_, game) => game).flatMap((game) =>
    (steps ?? stepsOf(def, { division }).map((_, step) => step))
      .toSorted((a, b) => b - a)
      .flatMap((step) =>
        factions.map((faction) => ({ faction, step, seed: seed + game, ...(division && { division }) })),
      ),
  );

/** What somebody does first with a full purse: hire, let squads rise, or in turn. */
export const HABITS = ["mixed", "many", "few"];

/**
 * The army of somebody who has won everything so far. `veteran`: and has unlocked every unit in games before.
 * `dare`: which challenge they always choose. `talent`: which one they always choose, or several with commas between, otherwise it differs.
 * `merging`: whether two become one as soon as the army is full. `gearing`: every third time something to carry, once
 * half of the army is there: before that, one more squad is worth more than any piece.
 */
export function armyAt(
  rules,
  def,
  {
    faction,
    step,
    seed,
    level,
    division = 0,
    veteran = false,
    habit = "mixed",
    dare = 0,
    talent,
    merging,
    gearing,
    way = false,
    order = 0,
  },
) {
  let state = startLadder(def, { faction, difficulty: level, seed });
  for (let fought = 0; ; fought++) {
    if (!stepOf(def, state)) state = nextDivision(def, state);
    // Not every battle has them all
    const offered = challengesOf(rules, def, state);
    const daring = (offered[dare] ?? offered[0]).id;
    state = spend(rules, def, state, { seed, veteran, habit, talent, merging, gearing });
    const brought = orderChoice(rules, def, state)[order];
    if (brought) state = takeOrder(rules, def, state, brought.id);
    if (state.won === step && (state.division ?? 0) === division)
      return takeWay(
        def,
        { ...state, fought, challenge: daring },
        way && otherWay(def, state, stepsOf(def, state)[step]) !== null,
      );
    const learned = Math.floor((def.experience.victory * STANDS) / 100);
    const squads = state.squads.map((squad) => ({
      ...squad,
      experience: neededBy(rules, def, squad) === null ? 0 : squad.experience + learned,
    }));
    const purse = sumOf(state.purse, rewardOf(def, state, daring));
    state = { ...state, won: state.won + 1, squads, purse };
  }
}

/** A unit and everything it can become. */
function formsOf(rules, first) {
  const forms = new Set([first]);
  for (const unit of forms) for (const to of unitDef(rules, unit).evolves?.to ?? []) forms.add(to);
  return forms;
}

function spend(rules, def, start, { seed, veteran, habit, talent, merging, gearing }) {
  let state = start;
  // Somebody in the first tournament has won only what came before in it
  const { division } = state;
  const before = division ? def.steps.length + (division - 1) * def.division.steps.length : 0;
  const victories = veteran ? Number.POSITIVE_INFINITY : before + state.won;
  const roles = def.armies[start.faction];
  // The same number would give every faction the same army
  const shift = seed + Object.keys(def.armies).indexOf(start.faction);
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
          : (forms.find((unit) => talent.split(",").includes(unitDef(rules, unit).talent)) ?? forms[0]);
      if (!form || !affordable(form)) continue;
      state = rise(rules, state, squad.id, form);
      return true;
    }
    return false;
  };
  // The weakest first, and only once nobody can rise: a rank is worth more than a level
  const drill = () => {
    const [squad] = state.squads
      .filter((one) => canTrain(rules, def, one))
      .toSorted((a, b) => (a.level ?? 0) - (b.level ?? 0));
    if (!squad || !canPay(state.purse, def.levels.cost)) return false;
    state = train(rules, def, state, squad.id);
    return true;
  };
  const unite = (turn) => {
    if (!merging || state.squads.length < def.limit || !canPay(state.purse, def.merge.cost)) return false;
    const [one, ...others] = mergersOf(rules, def, state, victories);
    for (const other of others) {
      const pair = [one.id, other.id];
      const forms = mergedForms(rules, def, state, victories, pair);
      if (forms.length === 0) continue;
      state = merge(rules, def, state, victories, pair, forms[(shift + turn) % forms.length]);
      return true;
    }
    return false;
  };
  const shop = (turn) => {
    if (!gearing || state.squads.length < def.limit / 2) return false;
    const wares = waresOf(rules, def, state).filter(({ cost }) => canPay(state.purse, cost));
    if (wares.length === 0) return false;
    state = buy(rules, def, state, wares[(shift + turn) % wares.length].id);
    return true;
  };
  for (let turn = state.won; ; turn++) {
    if (unite(turn) || (turn % 3 === 2 && shop(turn))) continue;
    const hiresFirst = habit === "many" || (habit === "mixed" && turn % 2 === 0);
    const done = hiresFirst ? hire(turn) || promote(turn) : promote(turn) || hire(turn);
    if (!done && !shop(turn) && !drill()) return handOut(rules, state);
  }
}

/** Each piece to the strongest who can carry it and has nothing yet. */
function handOut(rules, start) {
  const worth = ({ unit }) => unitDef(rules, unit).attack * unitDef(rules, unit).health;
  let state = start;
  const free = start.squads.toSorted((a, b) => worth(b) - worth(a));
  // Those that only some can carry first
  const items = Object.keys(start.gear ?? {}).toSorted(
    (a, b) => ableTo(rules, free, a).length - ableTo(rules, free, b).length,
  );
  for (const item of items) {
    const [squad] = ableTo(rules, free, item);
    if (squad) free.splice(free.indexOf(squad), 1);
    state = give(rules, state, item, squad?.id ?? null);
  }
  return state;
}
const ableTo = (rules, squads, item) => squads.filter(({ unit }) => canCarry(rules, item, unit));

export function playStep(rules, def, { player, ...options }) {
  const { faction, step, level } = options;
  let game = ladderBattle(rules, def, armyAt(rules, def, options));
  const { battle: start } = game;
  const army = armyAt(rules, def, options);
  let slowest = 0;
  const events = {};
  const all = [];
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
    all.push(...result.events);
    for (const { type } of result.events) events[type] = (events[type] ?? 0) + 1;
  }
  const { winner, round, squads } = game.battle;
  const left = squads.filter(({ side, health }) => side === "attacker" && health > 0).length;
  const wagers = {};
  if (def.wagers && winner) {
    const around = { before: army, steps: stepsOf(def, army).length };
    const done = achievedIn(start, game.battle, all, tally(start, all, def), around);
    // All that could be on offer here, not only what is drawn
    const every = { ...def, wagers: { ...def.wagers, offers: def.wagers.goals.length } };
    for (const wager of wagersOf(rules, every, army)) wagers[wager.id] = fulfils(wager, done);
  }
  return { faction, step, won: winner === "attacker", round, left, slowest, events, wagers };
}

/** One sign for each hex: `.` ground, `a` and `d` squads, `~` slow, `=` slippery, `+` heals, `%` gives way, `@` gate, `>` current, `o` circle, `x` closed, capitals obstacles. */
export function boardText(rules, { board, obstacles, squads, goal }) {
  const fields = Object.entries(board);
  const ground = ({ moveCost, slippery, mends, gives, leads, flows }) =>
    moveCost === null
      ? "x"
      : flows
        ? ">"
        : leads
          ? "@"
          : mends
            ? "+"
            : gives
              ? "%"
              : slippery
                ? "="
                : moveCost > 1
                  ? "~"
                  : ".";
  const sides = new Map(squads.map(({ hex, side }) => [hexKey(hex), side[0]]));
  const rows = [];
  for (const [key, { hex, terrain, height }] of fields) {
    const { column, row } = toOffset(hex);
    rows[row] ??= [];
    rows[row][column] =
      sides.get(key) ??
      obstacles[key]?.[0].toUpperCase() ??
      (goal?.hexes.includes(key) ? "o" : height > 0 ? "^" : ground(terrainDef(rules, terrain)));
  }
  return rows.map((signs, row) => `${row % 2 ? " " : ""}${signs.join(" ")}`).join("\n");
}

/** `count`: types of events, how often each happens in a battle. `wagers`: how often each is won by nobody trying. */
export function ladderText(results, count = [], wagers = false) {
  const played = results.filter(Boolean);
  const mean = (values) => (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1);
  const lines = ["battle   won  rounds  longest  left  slowest command"];
  for (const step of [...new Set(played.map((one) => one.step))].sort((a, b) => a - b)) {
    const rows = played.filter((one) => one.step === step);
    lines.push(
      [
        String(step + 1).padEnd(6),
        `${rows.filter(({ won }) => won).length}/${rows.length}`.padStart(4),
        mean(rows.map(({ round }) => round)).padStart(6),
        String(Math.max(...rows.map(({ round }) => round))).padStart(7),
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
  for (const type of count)
    lines.push(`${type}: ${mean(played.map(({ events }) => events[type] ?? 0))} per battle`);
  for (const id of wagers ? new Set(played.flatMap((one) => Object.keys(one.wagers))) : []) {
    const offered = played.filter((one) => id in one.wagers);
    lines.push(`${id}: ${offered.filter((one) => one.wagers[id]).length} of ${offered.length}`);
  }
  const missing = results.length - played.length;
  if (missing > 0) lines.push(`${missing} battles not played for lack of time`);
  return lines.join("\n");
}
