// Ground that changes by itself (GAME_DESIGN §6). Of `mini`: deck and wires (4 harm) change places.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawBoard } from "../../../src/core/battle/board.ts";
import { turningAt, turnsIn } from "../../../src/core/battle/rhythm.ts";
import { type BattleState, findSquad } from "../../../src/core/battle/state.ts";
import type { BattleEvent } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import type { BoardDef, RhythmDef } from "../../../src/story/types.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const swap = ["deck", "wires"] as const;

/** Everything is rubble, which never changes, besides these hexes. */
function moving(start: GameState, every: number, ground: Readonly<Record<string, string>>): GameState {
  const { battle } = start;
  assert.ok(battle);
  const board = Object.fromEntries(
    Object.entries(battle.board).map(([at, field]) => [at, { ...field, terrain: ground[at] ?? "rubble" }]),
  );
  return { ...start, battle: { ...battle, board, rhythm: { every, swap } } };
}
/** Everybody ends the turn until a round is over. */
function round(state: GameState): { state: GameState; battle: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let now = state;
  while (now.battle?.round === state.battle?.round && !now.battle?.winner) {
    const next = play(now, { type: "endTurn", squad: now.battle?.active ?? "" });
    now = next.state;
    events.push(...next.events);
  }
  assert.ok(now.battle);
  return { state: now, battle: now.battle, events };
}

test("two kinds of ground change places after every so many rounds, and it hurts whoever stands wrong", () => {
  const start = moving(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), 2, {
    [key(0, 0)]: "deck",
    [key(1, 0)]: "wires",
  });
  const first = round(start);
  assert.ok(!first.events.some(({ type }) => type === "groundTurned"));
  const second = round(first.state);
  assert.equal(second.battle.board[key(0, 0)]?.terrain, "wires");
  assert.equal(second.battle.board[key(1, 0)]?.terrain, "deck");
  const whole = findSquad(first.battle, "a1")?.health ?? 0;
  assert.equal(findSquad(second.battle, "a1")?.health, whole - 4);
  assert.equal(findSquad(second.battle, "d1")?.health, findSquad(first.battle, "d1")?.health);
  const types = second.events.map(({ type }) => type);
  assert.deepEqual(types.slice(types.indexOf("roundStarted")), [
    ...["roundStarted", "groundTurned", "squadHarmed", "turnStarted"],
  ]);
  // And back again two rounds later
  const fourth = round(round(second.state).state);
  assert.equal(fourth.battle.board[key(0, 0)]?.terrain, "deck");
});

test("it can decide a battle", () => {
  const weak = battleOf([at("welder", 0, 0)], [at("slinger", 4, 4)], { d1: { health: 3 } });
  assert.equal(round(moving(weak, 1, { [key(4, 4)]: "deck" })).battle.winner, "attacker");
});

test("everybody can see beforehand where and when", () => {
  const { battle } = moving(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), 3, {
    [key(2, 2)]: "deck",
    [key(3, 3)]: "wires",
  });
  assert.ok(battle);
  assert.deepEqual(
    [1, 2, 3, 4, 6].map((round) => turningAt(rules, battle, round).length),
    [0, 0, 1, 0, 1],
  );
  assert.deepEqual(turningAt(rules, battle, 3), [{ hex: fromOffset(2, 2), harm: 4 }]);
  assert.deepEqual(
    [1, 2, 3, 4].map((round) => turnsIn({ ...battle, round })),
    [3, 2, 1, 3],
  );
  assert.equal(turnsIn({ rhythm: null, round: 1 }), null);
  assert.deepEqual(turningAt(rules, { ...battle, rhythm: null }, 3), []);
});

test("a place brings its rhythm along", () => {
  const rhythm: RhythmDef = { every: 2, swap };
  const def: BoardDef = { id: "field", columns: 12, rows: 8, ground: "deck", features: [], rhythm };
  assert.deepEqual(drawBoard(rules, def, 1).rhythm, rhythm);
});
