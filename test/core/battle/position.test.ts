// What the place of a squad changes: height, cover, flanking, zones of control, own movement costs (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands } from "../../../src/core/apply.ts";
import { startBattle } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, board, play, raised, refusal, rules, undefended } from "../../fixtures/battle.ts";

const move = (column: number, row: number, squad = "a1"): Command => ({
  type: "moveSquad",
  squad,
  to: fromOffset(column, row),
});
const end = (squad: string): Command => ({ type: "endTurn", squad });

/** Damage of the attack and, if there is one, of the answer. */
function damages(start: GameState, squad: string, target: string): number[] {
  const { events } = play(start, { type: "attack", squad, target });
  return events.flatMap((event) => (event.type === "squadHit" ? [event.damage] : []));
}

test("high ground adds 15 %, low ground takes nothing away", () => {
  // Without a modifier a welder deals 8 to a slinger. The slinger answers wounded: 4 - 25 %
  const down = battleOf([at("welder", 2, 2)], [at("slinger", 3, 2)]);
  assert.deepEqual(damages(undefended(play(down, end("d1")).state), "a1", "d1"), [9, 3]);
  const up = battleOf([at("welder", 3, 2)], [at("slinger", 2, 2)]);
  assert.deepEqual(damages(undefended(play(up, end("d1")).state), "a1", "d1"), [8, 3]);
});

test("high ground also counts from a distance, once for any difference", () => {
  // Wounded, because 6 + 15 % would round down to 6 again: 6 - 25 % = 4, 6 - 25 % + 15 % = 5
  const level = battleOf([at("slinger", 1, 2)], [at("slinger", 4, 2)], { a1: { health: 5 } });
  assert.deepEqual(damages(level, "a1", "d1"), [4]);
  assert.deepEqual(damages(raised(level, 1, 2, 1), "a1", "d1"), [5]);
  assert.deepEqual(damages(raised(level, 1, 2, 3), "a1", "d1"), [5]);
});

test("from high ground an attack at a distance goes one hex further, but only downwards", () => {
  const level = battleOf([at("slinger", 0, 2)], [at("slinger", 4, 2)]);
  const shot: Command = { type: "attack", squad: "a1", target: "d1" };
  assert.equal(refusal(level, shot), "outOfRange");
  assert.equal(damages(raised(level, 0, 2, 1), "a1", "d1").length, 1);
  assert.equal(refusal(raised(raised(level, 0, 2, 1), 4, 2, 1), shot), "outOfRange");
  // Nobody swings an axe further
  const near = battleOf([at("welder", 2, 2)], [at("welder", 4, 2)]);
  assert.equal(refusal(raised(near, 2, 2, 1), shot), "outOfRange");
});

test("cover weakens attacks from a distance, not those from the next hex", () => {
  assert.deepEqual(damages(battleOf([at("slinger", 0, 0)], [at("welder", 2, 0)]), "a1", "d1"), [3]);
  assert.deepEqual(damages(battleOf([at("slinger", 1, 0)], [at("welder", 3, 0)]), "a1", "d1"), [4]);
  assert.deepEqual(damages(battleOf([at("slinger", 1, 0)], [at("welder", 2, 0)]), "a1", "d1")[0], 4);
});

test("flanking: a second squad next to the target, but not next to the attacker", () => {
  const target = [at("welder", 2, 2)];
  for (const [column, row] of [
    [3, 2],
    [2, 1],
    [2, 3],
  ] as const) {
    const start = battleOf([at("welder", 1, 2), at("welder", column, row)], target);
    assert.equal(damages(start, "a1", "d1")[0], 7, `${column},${row}`);
  }
  const sideBySide = battleOf([at("welder", 3, 2), at("welder", 2, 1)], target);
  assert.equal(damages(sideBySide, "a1", "d1")[0], 6);
  const routed = battleOf([at("welder", 1, 2), at("welder", 3, 2)], target, { a2: { health: 0 } });
  assert.equal(damages(routed, "a1", "d1")[0], 6);
});

test("an attack from a distance does not flank", () => {
  const start = battleOf([at("slinger", 0, 2), at("welder", 3, 2)], [at("welder", 2, 2)]);
  assert.deepEqual(damages(start, "a1", "d1"), [4]);
});

test("the answer has its own position, modifiers are added together", () => {
  // d1 stands higher and has d2 on the other side of a1: 6 + 15 % + 25 %
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2), at("welder", 0, 2)]);
  assert.deepEqual(damages(start, "a1", "d1"), [6, 8]);
});

test("a level up costs one point more, down nothing", () => {
  const far = [at("welder", 4, 4)];
  assert.equal(refusal(battleOf([at("slinger", 1, 2)], far), move(2, 2)), null);
  assert.equal(refusal(battleOf([at("slinger", 0, 2)], far), move(2, 2)), "unreachable");
  assert.equal(refusal(battleOf([at("slinger", 2, 2)], far), move(0, 2)), null);
});

test("two levels are a cliff in both directions, but attacks reach across", () => {
  const below = raised(battleOf([at("welder", 0, 2)], [at("welder", 4, 4)]), 1, 2, 2);
  assert.equal(refusal(below, move(1, 2)), "unreachable");
  const above = raised(battleOf([at("welder", 1, 2)], [at("welder", 4, 4)]), 1, 2, 2);
  assert.equal(refusal(above, move(0, 2)), "unreachable");
  const enemy = raised(battleOf([at("welder", 0, 2)], [at("welder", 1, 2)]), 1, 2, 2);
  assert.equal(damages(enemy, "a1", "d1").length, 2);
});

test("a hex next to an enemy ends the movement", () => {
  // From (4,2) to (2,2) only through (3,2), which lies next to (2,1)
  const start = battleOf([at("welder", 4, 2)], [at("welder", 2, 1)]);
  assert.equal(refusal(start, move(3, 2)), null);
  assert.equal(refusal(start, move(2, 2)), "unreachable");
  assert.ok(!legalCommands(rules, start, "amber").some((command) => sameMove(command, move(2, 2))));

  const free = battleOf([at("welder", 4, 2)], [at("welder", 0, 0)]);
  assert.equal(refusal(free, move(2, 2)), null);
  const routed = battleOf([at("welder", 4, 2)], [at("welder", 2, 1), at("welder", 0, 0)], {
    d1: { health: 0 },
  });
  assert.equal(refusal(routed, move(2, 2)), null);
});

test("leaving a zone of control is free, the next one stops again", () => {
  const start = battleOf([at("welder", 3, 2)], [at("welder", 2, 1)]);
  assert.equal(refusal(start, move(4, 3)), null);
  assert.equal(refusal(start, move(2, 2)), null);
  assert.equal(refusal(start, move(1, 2)), "unreachable");
});

test("a unit can have its own cost for a terrain, also where nobody else can go", () => {
  const far = [at("welder", 4, 4)];
  // Two points: only possible because rubble costs the slinger 1 instead of 2
  assert.equal(refusal(battleOf([at("slinger", 1, 0)], far), move(3, 0)), null);

  const placed = (unit: string) => ({ faction: "amber", squads: [{ id: "a1", ...at(unit, 1, 1) }] });
  const defender = { faction: "violet", squads: [{ id: "d1", ...at("welder", 4, 4) }] };
  const climbers = {
    ...rules,
    units: rules.units.map((unit) =>
      unit.id === "slinger" ? { ...unit, moveCosts: { bulkhead: 1 } } : unit,
    ),
  };
  const setup = (unit: string) => ({ board, sides: { attacker: placed(unit), defender } });
  assert.doesNotThrow(() => startBattle(climbers, setup("slinger")));
  assert.throws(() => startBattle(climbers, setup("welder")), /cannot stand/);
});

function sameMove(a: Command, b: Command): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
