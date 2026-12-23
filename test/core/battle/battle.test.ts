import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, legalCommands } from "../../../src/core/apply.ts";
import { turnQueue } from "../../../src/core/battle/order.ts";
import { findSquad, startBattle } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import { at, battleOf, board, play, refusal, rules } from "../../fixtures/battle.ts";

const move = (squad: string, column: number, row: number): Command => ({
  type: "moveSquad",
  squad,
  to: fromOffset(column, row),
});
const attack = (squad: string, target: string): Command => ({ type: "attack", squad, target });
const end = (squad: string): Command => ({ type: "endTurn", squad });

test("higher initiative acts first, equal squads alternate between the sides", () => {
  const { battle } = battleOf(
    [at("welder", 0, 0), at("welder", 0, 2), at("slinger", 0, 4)],
    [at("welder", 4, 0), at("welder", 4, 2)],
  );
  assert.ok(battle);
  const { current, next } = turnQueue(rules, battle);
  assert.deepEqual(
    current.map(({ id }) => id),
    ["a3", "a1", "d1", "a2", "d2"],
  );
  assert.deepEqual(next, current);
});

test("after the last squad a new round begins", () => {
  const start = battleOf([at("welder", 0, 0)], [at("slinger", 4, 4)], { d1: { countered: true } });
  const { battle, events } = play(start, end("d1"), end("a1"));
  assert.equal(battle.round, 2);
  assert.equal(findSquad(battle, "d1")?.countered, false);
  assert.deepEqual(events, [
    { type: "squadDefended", squad: "d1" },
    { type: "turnStarted", squad: "a1" },
    { type: "squadDefended", squad: "a1" },
    { type: "roundStarted", round: 2 },
    { type: "turnStarted", squad: "d1" },
  ]);
});

test("a move leads around impassable terrain and keeps the turn", () => {
  const start = battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]);
  const { battle, events } = play(start, move("a1", 1, 2));
  assert.equal(battle.active, "a1");
  assert.deepEqual(findSquad(battle, "a1")?.hex, fromOffset(1, 2));
  assert.deepEqual(events, [
    {
      type: "squadMoved",
      squad: "a1",
      path: [fromOffset(0, 0), fromOffset(0, 1), fromOffset(1, 2)],
    },
  ]);
  assert.equal(refusal(play(start, move("a1", 1, 2)).state, move("a1", 0, 2)), "alreadyMoved");
});

test("a squad cannot move too far, off the board, into walls or onto others", () => {
  const start = battleOf([at("welder", 0, 0), at("welder", 1, 0)], [at("welder", 4, 4)]);
  const targets: [number, number][] = [
    [4, 0],
    [-1, 0],
    [1, 1],
    [1, 0],
    [0, 0],
  ];
  for (const [column, row] of targets) {
    assert.equal(refusal(start, move("a1", column, row)), "unreachable", `${column},${row}`);
  }
});

test("own squads let through, enemies block", () => {
  // From (0,2) to (2,2) with 3 points only through (1,2)
  const from = at("welder", 0, 2);
  const own = battleOf([from, at("welder", 1, 2)], [at("welder", 4, 4)]);
  assert.equal(refusal(own, move("a1", 2, 2)), null);
  const enemy = battleOf([from], [at("welder", 1, 2)]);
  assert.equal(refusal(enemy, move("a1", 2, 2)), "unreachable");
  const routed = battleOf([from], [at("welder", 1, 2), at("welder", 4, 4)], { d1: { health: 0 } });
  assert.equal(refusal(routed, move("a1", 1, 2)), null);
});

test("an attack from the next hex is answered and ends the turn", () => {
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)]);
  const { battle, events } = play(start, attack("a1", "d1"));
  assert.deepEqual(events, [
    { type: "squadHit", squad: "a1", target: "d1", damage: 6, absorbed: 0, health: 14, counter: false },
    { type: "squadHit", squad: "d1", target: "a1", damage: 6, absorbed: 0, health: 14, counter: true },
    { type: "turnStarted", squad: "d1" },
  ]);
  assert.equal(battle.active, "d1");
});

test("a squad answers once per round", () => {
  const start = battleOf([at("welder", 1, 2), at("welder", 3, 2)], [at("welder", 2, 2)]);
  const { events } = play(start, attack("a1", "d1"), end("d1"), attack("a2", "d1"));
  assert.equal(events.filter((event) => event.type === "squadHit" && event.counter).length, 1);
});

test("an attack from a distance is not answered, not even by a ranged squad", () => {
  const start = battleOf([at("slinger", 0, 2)], [at("slinger", 3, 2)]);
  const { events } = play(start, attack("a1", "d1"));
  assert.deepEqual(
    events.map(({ type }) => type),
    ["squadHit", "turnStarted"],
  );
});

test("below half health a squad deals a quarter less, rounded down", () => {
  const strike = (health: number) => {
    const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { a1: { health } });
    const [hit] = play(start, attack("a1", "d1")).events;
    return hit?.type === "squadHit" ? hit.damage : null;
  };
  assert.equal(strike(10), 6);
  assert.equal(strike(9), 4);
});

test("a hit always costs at least 1 health", () => {
  const armoured = {
    ...rules,
    units: rules.units.map((unit) => ({ ...unit, armour: 99 })),
  };
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { a1: { health: 5 } });
  const result = apply(armoured, start, attack("a1", "d1"));
  assert.ok(result.ok);
  assert.partialDeepStrictEqual(result.events[0], { damage: 1, health: 19 });
});

test("a routed squad does not answer and loses its turn", () => {
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2), at("welder", 4, 4)], {
    d1: { health: 6 },
  });
  const { events } = play(start, attack("a1", "d1"));
  assert.deepEqual(events.slice(1), [
    { type: "squadRouted", squad: "d1" },
    { type: "turnStarted", squad: "d2" },
  ]);
});

test("the battle ends with the last squad of a side, also through a counterattack", () => {
  const won = play(
    battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { d1: { health: 1 } }),
    attack("a1", "d1"),
  );
  assert.equal(won.battle.winner, "attacker");
  assert.deepEqual(won.events.at(-1), { type: "battleEnded", winner: "attacker" });
  assert.equal(refusal(won.state, end("a1")), "battleOver");
  assert.deepEqual(legalCommands(rules, won.state, "amber"), []);

  const lost = play(
    battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { a1: { health: 1 } }),
    attack("a1", "d1"),
  );
  assert.equal(lost.battle.winner, "defender");
});

test("refuses commands with a reason", () => {
  const start = battleOf([at("welder", 0, 2), at("welder", 0, 0)], [at("welder", 2, 2), at("welder", 4, 4)], {
    d2: { health: 0 },
  });
  assert.equal(refusal({ ...start, battle: null }, end("a1")), "noBattle");
  assert.equal(refusal(start, end("d1")), "notActive");
  assert.equal(refusal(start, end("nobody")), "notActive");
  assert.equal(refusal(start, attack("a1", "a2")), "noTarget");
  assert.equal(refusal(start, attack("a1", "d2")), "noTarget");
  assert.equal(refusal(start, attack("a1", "nobody")), "noTarget");
  assert.equal(refusal(start, attack("a1", "d1")), "outOfRange");
});

test("a whole battle: every offered command is legal, only the side to act gets any, the state stays JSON", () => {
  let state = battleOf([at("welder", 0, 2), at("slinger", 0, 4)], [at("welder", 4, 2), at("slinger", 4, 0)]);
  for (let step = 0; step < 500 && !state.battle?.winner; step++) {
    const amber = legalCommands(rules, state, "amber");
    const violet = legalCommands(rules, state, "violet");
    assert.ok((amber.length === 0) !== (violet.length === 0));
    const commands = [...amber, ...violet];
    for (const command of commands) assert.equal(refusal(state, command), null);
    // Attack if possible, otherwise wander through the moves
    const choice = commands.find(({ type }) => type === "attack") ?? commands[(step * 7) % commands.length];
    assert.ok(choice);
    state = play(state, choice).state;
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
  }
  assert.ok(state.battle?.winner);
});

test("an impossible setup is an error", () => {
  assert.throws(() => battleOf([], [at("welder", 0, 0)]), /no squads/);
  assert.throws(() => battleOf([at("welder", 1, 1)], [at("welder", 0, 0)]), /cannot stand/);
  assert.throws(() => battleOf([at("welder", 9, 0)], [at("welder", 0, 0)]), /cannot stand/);
  assert.throws(() => battleOf([at("welder", 0, 0)], [at("welder", 0, 0)]), /same hex/);
  assert.throws(() => battleOf([at("ghost", 0, 0)], [at("welder", 0, 0)]), /Unknown unit "ghost"/);
  const twice = { faction: "amber", squads: [{ id: "x", ...at("welder", 0, 0) }] };
  const other = { faction: "violet", squads: [{ id: "x", ...at("welder", 4, 0) }] };
  assert.throws(
    () => startBattle(rules, { board, sides: { attacker: twice, defender: other } }),
    /used twice/,
  );
});
