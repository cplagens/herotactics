// Chests (GAME_DESIGN §6). Of `mini`: the safe holds 4 credits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, play, refusal, rules } from "../../fixtures/battle.ts";

const open: Command = { type: "hitObstacle", squad: "a1", target: fromOffset(1, 0) };

/** A safe on 1,0. */
function withSafe(start: GameState): GameState {
  assert.ok(start.battle);
  return { ...start, battle: { ...start.battle, obstacles: { [hexKey(fromOffset(1, 0))]: "safe" } } };
}

test("whoever stands beside a chest can open it once, for their side and instead of anything else", () => {
  const start = withSafe(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]));
  assert.ok(start.battle);
  assert.ok(legalBattleCommands(rules, start.battle).some(({ type }) => type === "hitObstacle"));
  const { battle, events } = play(start, open);
  assert.deepEqual(battle.spoils, { attacker: { credits: 4 }, defender: {} });
  assert.deepEqual(battle.obstacles, {});
  assert.equal(battle.active, "d1");
  const [taken] = events;
  assert.equal(taken?.type, "lootTaken");
  // The display knows only the event
  assert.ok(taken);
  const shown = afterEvent(start.battle, taken);
  assert.deepEqual([shown.obstacles, shown.spoils], [{}, battle.spoils]);
});

test("nobody opens a chest from afar", () => {
  const start = withSafe(battleOf([at("slinger", 3, 0)], [at("welder", 4, 4)]));
  assert.equal(refusal(start, open), "outOfRange");
});
