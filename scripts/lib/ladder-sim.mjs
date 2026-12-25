// Plays the battles of a ladder with the AI on both sides, for `npm run ladder` and its test. Each battle stands on its
// own, so that all cores can share them.
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { apply } from "../../src/core/apply.ts";
import { findSquad } from "../../src/core/battle/state.ts";
import { ladderBattle, recruit, recruitsOf, startLadder } from "../../src/core/ladder.ts";
import { unitDef } from "../../src/core/rules.ts";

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

/** The army of somebody who has won everything so far. `veteran`: and has unlocked every unit in games before. */
export function armyAt(rules, def, { faction, step, seed, level, veteran = false }) {
  let state = startLadder(def, { faction, difficulty: level, seed });
  for (let won = 0; won <= step; won++) {
    // Somebody in the first tournament has won only what came before in it
    const victories = veteran ? Number.POSITIVE_INFINITY : won;
    const offers = recruitsOf(def, { ...state, won }, victories);
    state = recruit(def, { ...state, won }, offers[(seed + won) % offers.length], victories);
  }
  const squads = state.squads.map((squad, joined) => {
    let experience = Math.floor(((step - joined) * def.experience.victory * STANDS) / 100);
    let { unit } = squad;
    for (let next = unitDef(rules, unit).evolves; next && experience >= next.experience; ) {
      experience -= next.experience;
      [unit] = next.to;
      next = unitDef(rules, unit).evolves;
    }
    return { ...squad, unit, experience };
  });
  return { ...state, won: step, fought: step, squads };
}

export function playStep(rules, def, { faction, step, seed, level, player, veteran }) {
  let game = ladderBattle(rules, def, armyAt(rules, def, { faction, step, seed, level, veteran }));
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
  const missing = results.length - played.length;
  if (missing > 0) lines.push(`${missing} battles not played for lack of time`);
  return lines.join("\n");
}
