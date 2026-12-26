// A circle that brings points (GAME_DESIGN §6). On the hangar of `mini`, the circle: 2,0 to 2,4, the column in the middle.
import assert from "node:assert/strict";
import { test } from "node:test";
import { givesUp } from "../../../src/ai/battle/giveUp.ts";
import { circleOf, drawBoard, turned } from "../../../src/core/battle/board.ts";
import { circlesOf, holderOf } from "../../../src/core/battle/goal.ts";
import type { Goal } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import type { BoardDef } from "../../../src/story/types.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";
import mini from "../../fixtures/stories/mini/story.ts";

const end = (squad: string) => ({ type: "endTurn", squad }) as const;
const NONE = { attacker: 0, defender: 0 };

function withCircle(state: GameState, points: Goal["points"] = NONE, needed = 2): GameState {
  assert.ok(state.battle);
  const hexes = [0, 1, 2, 3, 4].map((row) => hexKey(fromOffset(2, row)));
  return { ...state, battle: { ...state.battle, goal: { hexes, needed, points } } };
}
const inside = () => battleOf([at("welder", 2, 2)], [at("welder", 4, 0)]);

test("whoever has more squads in the circle at the end of a round gets a point", () => {
  const { battle, events } = play(withCircle(inside()), end("a1"), end("d1"));
  assert.deepEqual(events.slice(-3), [
    { type: "roundStarted", round: 2 },
    { type: "pointWon", side: "attacker", points: 1, needed: 2 },
    { type: "turnStarted", squad: "a1" },
  ]);
  assert.deepEqual(battle.goal?.points, { attacker: 1, defender: 0 });
});

test("the last point is the victory, whoever still stands", () => {
  const { battle, events } = play(withCircle(inside(), { attacker: 1, defender: 1 }), end("a1"), end("d1"));
  assert.equal(battle.winner, "attacker");
  assert.deepEqual(events.at(-1), { type: "battleEnded", winner: "attacker" });
});

test("as many of both sides bring nobody a point, and neither do the routed", () => {
  const both = withCircle(battleOf([at("welder", 2, 0)], [at("welder", 2, 4)]));
  assert.ok(both.battle);
  assert.equal(holderOf(both.battle), null);
  assert.deepEqual(play(both, end("a1"), end("d1")).battle.goal?.points, NONE);
  const fallen = battleOf([at("welder", 2, 0)], [at("welder", 2, 4), at("welder", 4, 0)], {
    d1: { health: 0 },
  });
  assert.equal(holderOf(withCircle(fallen).battle ?? assert.fail()), "attacker");
});

test("without a circle nothing is counted", () => {
  const { battle, events } = play(inside(), end("a1"), end("d1"));
  assert.equal(battle.goal, null);
  assert.ok(!events.some(({ type }) => type === "pointWon"));
});

test("the circle of a board is free, and the same from both edges", () => {
  const def: BoardDef = mini.boards.find(({ id }) => id === "airlock") ?? assert.fail();
  const circle = new Set<string>(circleOf(def).map(hexKey));
  assert.equal(circle.size, 10);
  for (const hex of circleOf(def)) assert.ok(circle.has(hexKey(turned(def, hex))));
  for (let seed = 0; seed < 20; seed++) {
    const { obstacles, goal } = drawBoard(mini, def, seed);
    assert.deepEqual(goal, { hexes: [...circle], needed: 2 });
    assert.ok(Object.keys(obstacles).length > 0);
    assert.ok(Object.keys(obstacles).every((key) => !circle.has(key)));
  }
});

test("the AI does not give up while it is ahead by points", () => {
  const weak = battleOf([at("welder", 0, 0)], [at("welder", 4, 0)], { a1: { health: 2 } });
  assert.ok(weak.battle);
  const later = { ...weak, battle: { ...weak.battle, round: 3 } };
  assert.equal(givesUp(rules, withCircle(later).battle ?? assert.fail()), true);
  const ahead = withCircle(later, { attacker: 1, defender: 0 });
  assert.equal(givesUp(rules, ahead.battle ?? assert.fail()), false);
});

/** Three circles of one hex each, in the column in the middle. */
const three = (state: GameState): NonNullable<GameState["battle"]> => {
  assert.ok(state.battle);
  const hexes = [0, 2, 4].map((row) => hexKey(fromOffset(2, row)));
  return { ...state.battle, goal: { hexes, needed: 2, points: NONE } };
};

test("of several circles whoever holds more gets the point, however many squads crowd in one", () => {
  const more = three(battleOf([at("welder", 2, 0), at("welder", 2, 2)], [at("welder", 2, 4)]));
  assert.deepEqual(
    circlesOf(more).map(({ lead }) => lead),
    [1, 1, -1],
  );
  assert.equal(holderOf(more), "attacker");
  assert.equal(holderOf(three(battleOf([at("welder", 2, 0)], [at("welder", 2, 4)]))), null);
});

test("three circles lie apart, are free, and the same from both edges", () => {
  const base: BoardDef = mini.boards.find(({ id }) => id === "airlock") ?? assert.fail();
  for (const columns of [13, 14, 15]) {
    const def: BoardDef = { ...base, columns, rows: 10, circle: { points: 3, apart: true } };
    const all = circleOf(def).map(hexKey);
    for (const hex of circleOf(def)) assert.ok(all.includes(hexKey(turned(def, hex))));
    const goal = { hexes: all, needed: 3, points: NONE };
    const sizes = circlesOf({ goal, squads: [] }).map(({ hexes }) => hexes.size);
    assert.deepEqual(sizes, [7, 4, 7]);
  }
});
