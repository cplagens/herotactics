import assert from "node:assert/strict";
import { test } from "node:test";
import { type PastTurn, reportOn } from "../../src/ai/battle/report.ts";
import type { Command } from "../../src/core/commands.ts";
import type { GameState } from "../../src/core/state.ts";
import { at, battleOf, play, rules } from "../fixtures/battle.ts";

/** Each command is a whole turn. */
function turnsOf(start: GameState, ...commands: readonly Command[]): PastTurn[] {
  let state = start;
  return commands.map((command) => {
    const before = state.battle;
    state = play(state, command).state;
    assert.ok(before && state.battle);
    return { before, after: state.battle };
  });
}
const end = (squad: string): Command => ({ type: "endTurn", squad });
const attack = (squad: string, target: string): Command => ({ type: "attack", squad, target });

test("a missed chance is a turning point, with what would have been better", () => {
  // The slinger could have routed the welder in front of it
  const start = battleOf([at("slinger", 1, 2)], [at("welder", 3, 2), at("welder", 4, 4)], {
    d1: { health: 3 },
  });
  const turns = turnsOf(start, end("a1"), end("d1"));
  const [point, ...others] = reportOn(rules, turns, "attacker");
  assert.equal(point?.turn, 0);
  assert.deepEqual(point?.instead?.at(-1), attack("a1", "d1"));
  assert.deepEqual(others, []);
});

test("a good turn is one too, with nothing to improve, and the other side sees it the other way round", () => {
  const start = battleOf([at("slinger", 1, 2)], [at("welder", 3, 2), at("welder", 4, 4)], {
    d1: { health: 3 },
  });
  const turns = turnsOf(start, attack("a1", "d1"), end("d2"));
  const [own] = reportOn(rules, turns, "attacker");
  assert.ok(own && own.turn === 0 && own.swing > 0);
  assert.equal(own.instead, null);
  const [other] = reportOn(rules, turns, "defender");
  assert.ok(other && other.turn === 0 && other.swing < 0);
  // What the enemy could have done instead is no advice
  assert.equal(other.instead, null);
});

test("the greatest missed chance has a place, however hard the enemy strikes", () => {
  const start = battleOf([at("slinger", 1, 2)], [at("slinger", 4, 2)]);
  // Could shoot back, but only takes it
  const round = [end("a1"), attack("d1", "a1")];
  const points = reportOn(rules, turnsOf(start, ...round, ...round), "attacker");
  assert.ok(points.some(({ instead }) => instead?.some(({ type }) => type === "attack")));
});

test("at most three, in the order of the battle, never the blow that ended it", () => {
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)]);
  const blows = ["a1 d1", "d1 a1", "a1 d1", "d1 a1"].map((blow) => {
    const [squad = "", target = ""] = blow.split(" ");
    return attack(squad, target);
  });
  const turns = turnsOf(start, ...blows.slice(0, 3));
  const points = reportOn(rules, turns, "attacker").map(({ turn }) => turn);
  assert.ok(points.length <= 3);
  assert.deepEqual(
    points,
    points.toSorted((a, b) => a - b),
  );
  const last = battleOf([at("slinger", 1, 2)], [at("welder", 3, 2)], { d1: { health: 3 } });
  assert.deepEqual(reportOn(rules, turnsOf(last, attack("a1", "d1")), "attacker"), []);
});
