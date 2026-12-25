// Levers (GAME_DESIGN §6). Of `mini`: the switch turns every deck into wires (4 harm) and all wires into deck.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, refusal, rules } from "../../fixtures/battle.ts";

const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const pull: Command = { type: "hitObstacle", squad: "a1", target: fromOffset(1, 0) };

/** Everything is rubble, which no lever changes, besides these hexes. The lever stands at 1,0. */
function levered(start: GameState, ground: Readonly<Record<string, string>>): GameState {
  const { battle } = start;
  assert.ok(battle);
  const board = Object.fromEntries(
    Object.entries(battle.board).map(([at, field]) => [at, { ...field, terrain: ground[at] ?? "rubble" }]),
  );
  return { ...start, battle: { ...battle, board, obstacles: { [key(1, 0)]: "switch" } } };
}

test("a lever swaps two kinds of ground, and hurts whoever stands where it gets dangerous", () => {
  const start = levered(battleOf([at("welder", 0, 0)], [at("welder", 3, 0), at("welder", 4, 0)]), {
    [key(3, 0)]: "deck",
    [key(4, 0)]: "wires",
  });
  const { battle, events } = play(start, pull);
  assert.deepEqual(events.slice(0, 2), [
    {
      ...{ type: "leverPulled", squad: "a1", obstacle: "switch", hex: fromOffset(1, 0) },
      changed: [
        { hex: fromOffset(3, 0), to: "wires" },
        { hex: fromOffset(4, 0), to: "deck" },
      ],
    },
    { type: "squadHarmed", squad: "d1", terrain: "wires", damage: 4, absorbed: 0, health: 16 },
  ]);
  assert.equal(findSquad(battle, "d2")?.health, 20);
  // It breaks off: nobody can pull it back
  assert.deepEqual(battle.obstacles, {});
  assert.equal(battle.active, "d1");
});

test("whoever pulls it pays only once, at the end of the turn", () => {
  const start = levered(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), { [key(0, 0)]: "deck" });
  assert.equal(findSquad(play(start, pull).battle, "a1")?.health, 16);
});

test("it can win a battle, and the forecast knows whom it hurts", () => {
  const weak = { d1: { health: 4 } };
  const start = levered(battleOf([at("welder", 0, 0)], [at("welder", 3, 0)], weak), { [key(3, 0)]: "deck" });
  assert.equal(play(start, pull).battle.winner, "attacker");
  const seen = foresee(rules, start, pull as Extract<Command, { type: "hitObstacle" }>);
  assert.ok(seen.ok && seen.events.some(({ event, certain }) => event.type === "squadRouted" && certain));
});

test("only from beside it, and only if there is something to change", () => {
  const far = levered(battleOf([at("slinger", 3, 0)], [at("welder", 4, 4)]), { [key(4, 4)]: "deck" });
  assert.equal(refusal(far, pull), "outOfRange");
  const idle = levered(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), {});
  assert.equal(refusal(idle, pull), "noEffect");
  assert.ok(idle.battle);
  assert.ok(!legalBattleCommands(rules, idle.battle).some(({ type }) => type === "hitObstacle"));
});
