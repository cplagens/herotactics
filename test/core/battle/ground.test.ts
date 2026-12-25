// Ground that hurts (GAME_DESIGN §6). Of `mini`: wires cost 4 health.
import assert from "node:assert/strict";
import { test } from "node:test";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, raised, rules } from "../../fixtures/battle.ts";

const end = (squad: string): Command => ({ type: "endTurn", squad });
const move = (squad: string, column: number, row: number): Command => ({
  ...{ type: "moveSquad", squad },
  to: fromOffset(column, row),
});
const push = (column: number, row: number): Command => ({
  ...{ type: "useAbility", squad: "a1", ability: 1 },
  target: fromOffset(column, row),
});

function wired(start: GameState, ...places: readonly (readonly [number, number])[]): GameState {
  const { battle } = start;
  assert.ok(battle);
  const board = { ...battle.board };
  for (const [column, row] of places) {
    const key = hexKey(fromOffset(column, row));
    const field = board[key];
    assert.ok(field);
    board[key] = { ...field, terrain: "wires" };
  }
  return { ...start, battle: { ...battle, board } };
}
const typesOf = (events: readonly { readonly type: string }[]) => events.map(({ type }) => type);

test("whoever is shoved onto it is hurt, past the armour but not past the shield", () => {
  const start = wired(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]), [3, 2]);
  const { battle, events } = play(start, push(1, 2));
  assert.deepEqual(events[1], {
    ...{ type: "squadHarmed", squad: "d1", terrain: "wires" },
    ...{ damage: 4, absorbed: 0, health: 16 },
  });
  assert.equal(findSquad(battle, "d1")?.health, 16);
  const shielded = wired(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)], { d1: { shield: 3 } }), [3, 2]);
  assert.partialDeepStrictEqual(findSquad(play(shielded, push(1, 2)).battle, "d1"), {
    health: 19,
    shield: 0,
  });
});

test("a shove across it does no harm, and one onto it can rout and win", () => {
  const over = wired(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]), [2, 2]);
  assert.deepEqual(typesOf(play(over, push(1, 2)).events), ["squadShoved", "turnStarted"]);
  const weak = wired(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)], { d1: { health: 4 } }), [3, 2]);
  const { battle, events } = play(weak, push(1, 2));
  assert.deepEqual(typesOf(events), ["squadShoved", "squadHarmed", "squadRouted", "battleEnded"]);
  assert.equal(battle.winner, "attacker");
});

test("whoever falls onto it is hurt twice", () => {
  const start = wired(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]), [3, 2]);
  const cliff = raised(raised(start, 1, 2, 2), 2, 2, 2);
  assert.deepEqual(typesOf(play(cliff, push(1, 2)).events).slice(0, 3), [
    "squadShoved",
    "squadFell",
    "squadHarmed",
  ]);
});

test("it hurts at the end of a turn there, not on the way and not while waiting", () => {
  const start = wired(battleOf([at("welder", 0, 0), at("welder", 0, 4)], [at("welder", 4, 4)]), [1, 0]);
  const stays = play(start, move("a1", 1, 0));
  assert.deepEqual(typesOf(stays.events), ["squadMoved"]);
  const ended = play(stays.state, end("a1"));
  assert.deepEqual(typesOf(ended.events), ["squadHarmed", "turnStarted"]);
  assert.equal(findSquad(ended.battle, "a1")?.health, 16);

  const standing = wired(battleOf([at("welder", 1, 0)], [at("welder", 4, 4)]), [1, 0]);
  const waits = play(standing, { type: "wait", squad: "a1" });
  assert.equal(findSquad(waits.battle, "a1")?.health, 20);
  // Once in each turn for whoever stays
  assert.equal(findSquad(play(standing, end("a1"), end("d1"), end("a1")).battle, "a1")?.health, 12);
});

test("the forecast says so, with what luck can make of it", () => {
  const start = wired(battleOf([at("welder", 2, 2)], [at("welder", 3, 2)]), [2, 2]);
  assert.ok(start.battle);
  const lucky = { ...start, battle: { ...start.battle, luck: 40 } };
  const foreseen = foresee(rules, lucky, { type: "attack", squad: "a1", target: "d1" });
  assert.ok(foreseen.ok);
  const hurt = foreseen.events.find(({ event }) => event.type === "squadHarmed");
  assert.ok(hurt?.certain && hurt.span);
  assert.deepEqual(hurt.span.damage, [4, 4]);
  // The strike back came before it
  assert.ok(hurt.span.health[0] < hurt.span.health[1] && hurt.span.health[1] < 16);
});
