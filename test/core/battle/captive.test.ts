// Captives (GAME_DESIGN §6). Of `mini`: in the cell waits a slinger for amber or a winch for violet, with half of its health.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import { startLadder } from "../../../src/core/ladder.ts";
import { achievedIn } from "../../../src/core/ladderBadges.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, play, refusal, rules } from "../../fixtures/battle.ts";

const def = rules.ladders[0] ?? assert.fail();
const cell = fromOffset(1, 0);
const id = `freed ${hexKey(cell)}`;
const free = (squad: string): Command => ({ type: "hitObstacle", squad, target: cell });

function withCell(start: GameState): GameState {
  assert.ok(start.battle);
  return { ...start, battle: { ...start.battle, obstacles: { [hexKey(cell)]: "cell" } } };
}

test("whoever stands beside a captive can free it, and it fights for them from the next round on", () => {
  const start = withCell(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]));
  assert.ok(start.battle);
  assert.ok(legalBattleCommands(rules, start.battle).some(({ type }) => type === "hitObstacle"));
  const { state, battle, events } = play(start, free("a1"));
  const freed = findSquad(battle, id);
  assert.deepEqual(
    [freed?.unit, freed?.side, freed?.health, freed?.acted, freed?.hex],
    ["slinger", "attacker", 6, true, cell],
  );
  assert.deepEqual(battle.obstacles, {});
  assert.equal(battle.active, "d1");
  // The display knows only the event
  const [first] = events;
  assert.ok(first?.type === "captiveFreed");
  const shown = afterEvent(start.battle, first);
  assert.deepEqual([shown.obstacles, shown.squads.at(-1)], [{}, freed]);
  // The fastest of them, but only now
  const next = play(state, { type: "endTurn", squad: "d1" }).battle;
  assert.deepEqual([next.round, next.active], [2, id]);
});

test("for each faction somebody else is held there", () => {
  const start = withCell(battleOf([at("welder", 4, 4)], [at("slinger", 0, 0)]));
  assert.equal(start.battle?.active, "d1");
  const { battle } = play(start, free("d1"));
  assert.deepEqual([findSquad(battle, id)?.unit, findSquad(battle, id)?.side], ["winch", "defender"]);
});

test("nobody frees a captive from afar", () => {
  const start = withCell(battleOf([at("slinger", 3, 0)], [at("welder", 4, 4)]));
  assert.equal(refusal(start, free("a1")), "outOfRange");
});

test("a freed one counts as an own squad for what is achieved", () => {
  const start = withCell(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]));
  const { battle, events } = play(start, free("a1"));
  assert.ok(start.battle);
  const fell = { type: "squadFell", squad: id, damage: 6, absorbed: 0, health: 0, deep: true } as const;
  const end = { ...battle, winner: "attacker" as const };
  const before = startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 });
  // In the turn of a1, as if they had shoved it themselves
  const done = achievedIn(start.battle, end, [...events.slice(0, 1), fell], new Map(), { before, steps: 3 });
  assert.deepEqual([done.own, done.foes, done.chasm], [2, 1, 0]);
});
