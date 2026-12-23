// Putting a turn off, defending and giving up (GAME_DESIGN §6). Boards and units: test/fixtures/battle.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands } from "../../../src/core/apply.ts";
import { turnQueue } from "../../../src/core/battle/order.ts";
import { type BattleState, findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import { at, battleOf, play, refusal, rules } from "../../fixtures/battle.ts";

const wait = (squad: string): Command => ({ type: "wait", squad });
const end = (squad: string): Command => ({ type: "endTurn", squad });
const retreat = (squad: string): Command => ({ type: "retreat", squad });
const attack = (squad: string, target: string): Command => ({ type: "attack", squad, target });
const move = (squad: string, column: number, row: number): Command => ({
  type: "moveSquad",
  squad,
  to: fromOffset(column, row),
});
const queue = (battle: BattleState) => turnQueue(rules, battle).current.map(({ id }) => id);

// Slingers (initiative 10) before welders (8), so: a1, d1, a2
const three = () => battleOf([at("slinger", 0, 2), at("welder", 0, 0)], [at("slinger", 4, 4)]);

test("whoever waits comes after everyone who has not, in the usual order, and only in this round", () => {
  const first = play(three(), wait("a1"));
  assert.deepEqual(first.events, [
    { type: "squadWaited", squad: "a1" },
    { type: "turnStarted", squad: "d1" },
  ]);
  assert.deepEqual(queue(first.battle), ["d1", "a2", "a1"]);
  const both = play(first.state, wait("d1"), end("a2"));
  assert.deepEqual(queue(both.battle), ["a1", "d1"]);
  const { battle } = play(both.state, end("a1"), end("d1"));
  assert.equal(battle.round, 2);
  assert.deepEqual(queue(battle), ["a1", "d1", "a2"]);
  assert.equal(refusal(play(both.state, end("a1"), end("d1")).state, wait("a1")), null);
});

test("waiting: once per round, not after a move, and not as the last one", () => {
  assert.equal(refusal(play(three(), move("a1", 1, 2)).state, wait("a1")), "alreadyMoved");
  const again = play(three(), wait("a1"), end("d1"), end("a2"));
  assert.equal(refusal(again.state, wait("a1")), "alreadyWaited");
  assert.equal(refusal(play(three(), end("a1"), end("d1")).state, wait("a2")), "nobodyLeft");
});

test("poison and reloading count a turn once, even if it was put off", () => {
  const change = { d1: { poison: { damage: 2, turns: 3 }, reload: [2] } };
  const start = battleOf([at("welder", 0, 2)], [at("launcher", 4, 4)], change);
  const begun = play(start, end("d1"), end("a1"));
  const values = ({ squads }: BattleState) =>
    squads.filter(({ id }) => id === "d1").map(({ health, poison, reload }) => ({ health, poison, reload }));
  assert.deepEqual(values(begun.battle), [{ health: 10, poison: { damage: 2, turns: 2 }, reload: [1] }]);
  const back = play(begun.state, wait("d1"), end("a1"));
  assert.equal(back.battle.active, "d1");
  assert.deepEqual(values(back.battle), values(begun.battle));
});

test("ending the turn without a move defends: a quarter less damage until the next turn begins", () => {
  const start = battleOf([at("welder", 1, 2)], [at("slinger", 2, 2)]);
  // 8 without defending
  const held = play(start, end("d1"));
  assert.equal(findSquad(held.battle, "d1")?.defending, true);
  const { events, battle } = play(held.state, attack("a1", "d1"));
  assert.partialDeepStrictEqual(events[0], { type: "squadHit", damage: 6 });
  // Round 2, the slinger is on turn again
  assert.deepEqual([battle.active, findSquad(battle, "d1")?.defending], ["d1", false]);
});

test("neither a move nor an attack nor waiting defends", () => {
  const start = battleOf([at("welder", 0, 2)], [at("slinger", 4, 2)]);
  const moved = play(start, move("d1", 3, 2), end("d1"));
  assert.equal(findSquad(moved.battle, "d1")?.defending, false);
  assert.ok(moved.events.every(({ type }) => type !== "squadDefended"));
  assert.equal(findSquad(play(start, wait("d1")).battle, "d1")?.defending, false);
  const near = battleOf([at("welder", 1, 2)], [at("slinger", 2, 2)]);
  assert.equal(findSquad(play(near, attack("d1", "a1")).battle, "d1")?.defending, false);
});

test("a retreat ends the battle and costs the slowest squad half its health", () => {
  const start = battleOf([at("welder", 0, 0), at("slinger", 0, 2)], [at("welder", 4, 2)], {
    a2: { health: 11 },
  });
  assert.equal(refusal(start, retreat("a2")), "tooEarly");
  const second = play(start, end("a2"), end("a1"), end("d1"));
  const { events, battle } = play(second.state, retreat("a2"));
  // Slinger: speed 2, welder: speed 3
  assert.deepEqual(events, [
    { type: "sideRetreated", side: "attacker", squad: "a2", damage: 5, health: 6 },
    { type: "battleEnded", winner: "defender" },
  ]);
  assert.equal(findSquad(battle, "a1")?.health, 20);
  assert.equal(refusal(play(second.state, move("a2", 1, 2)).state, retreat("a2")), "alreadyMoved");
});

test("what is offered: wait and retreat only when possible", () => {
  const types = (state: Parameters<typeof legalCommands>[1], actor: string) =>
    new Set(legalCommands(rules, state, actor).map(({ type }) => type));
  assert.deepEqual(
    [types(three(), "amber").has("wait"), types(three(), "amber").has("retreat")],
    [true, false],
  );
  const second = play(three(), end("a1"), end("d1"), end("a2")).state;
  assert.equal(types(second, "amber").has("retreat"), true);
  const moved = types(play(second, move("a1", 1, 2)).state, "amber");
  assert.deepEqual([moved.has("wait"), moved.has("retreat"), moved.has("endTurn")], [false, false, true]);
});
