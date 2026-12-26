// Two ways to the next battle of a ladder (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBattle, findLadder, type LadderState, startLadder, stepOf } from "../../src/core/ladder.ts";
import { foeOf, foesOf, ladderBattle, takeWay } from "../../src/core/ladderBattle.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import { stake, wagersOf } from "../../src/core/ladderWager.ts";
import { otherWay, usualStep } from "../../src/core/ladderWays.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const roster = findLadder(mini, "roster") as LadderDef;
const def: LadderDef = {
  ...roster,
  armies: { ...roster.armies, strays: ["welder", "slinger"] },
  ways: { from: 2, maps: ["hangar", "arcade"] },
  wagers: {
    ...{ from: 1, offers: 1, stake: { credits: 4 } },
    goals: [{ id: "quick", goal: { of: "fast", rounds: 5, foes: 1 }, prize: { credits: 9 } }],
  },
};
const army = (change: Partial<LadderState> = {}): LadderState => ({
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 3 }),
  squads: [{ id: "a1", unit: "welder", experience: 0 }],
  won: 1,
  ...change,
});
const wayOf = (state: LadderState, of = def) => otherWay(of, state);

test("the other way leads elsewhere and to somebody else, and stays the same", () => {
  const way = wayOf(army());
  assert.equal(way?.map, "arcade");
  assert.notEqual(way?.foe, foeOf(def, army()));
  assert.notEqual(way?.foe, "amber");
  assert.deepEqual(wayOf(army({ fought: 7 })), way);
  assert.equal(wayOf(army({ won: 0 })), null);
  assert.equal(wayOf(army({ won: 3 })), null);
  const led = { ...def, steps: def.steps.map((step) => ({ ...step, boss: true as const })) };
  assert.equal(wayOf(army(), led), null);
});

test("whoever takes it meets as many enemies for the same reward", () => {
  const usual = army();
  const other = takeWay(def, usual, true);
  assert.equal(stepOf(def, other)?.map, "arcade");
  assert.deepEqual(stepOf(def, other)?.reward, stepOf(def, usual)?.reward);
  assert.equal(foeOf(def, other), wayOf(usual)?.foe);
  assert.equal(foesOf(mini, def, other).length, foesOf(mini, def, usual).length);
  assert.equal(ladderBattle(mini, def, other).battle?.sides.defender, foeOf(def, other));
  assert.deepEqual(takeWay(def, other, false), usual);
  assert.throws(() => takeWay(def, army({ won: 0 }), true));
});

test("a wager belongs to a place: its stake comes back on another way", () => {
  assert.equal(wagersOf(mini, def, army()).length, 1);
  const other = takeWay(def, stake(mini, def, army(), "quick"), true);
  assert.deepEqual([other.wager, other.purse], [undefined, { credits: 30 }]);
});

test("after the battle the choice is open again, and storage keeps it until then", () => {
  const other = takeWay(def, army(), true);
  assert.deepEqual(readLadder(mini, def, JSON.parse(JSON.stringify(other))), other);
  assert.equal(readLadder(mini, roster, JSON.parse(JSON.stringify(other)))?.way, undefined);
  const { battle } = ladderBattle(mini, def, other);
  assert.ok(battle);
  for (const winner of ["attacker", "defender"] as const)
    assert.equal(afterBattle(mini, def, other, { ...battle, winner }).state.way, undefined);
});

test("the place of a battle is drawn for each game and each division, and none comes twice", () => {
  const [step] = def.steps;
  assert.ok(step);
  const maps = ["hangar", "arcade", "yard"];
  const drawn = { ...step, map: "hangar", others: ["arcade", "yard"] };
  const wide = { ...def, steps: [drawn, drawn, { ...step, map: "ring" }, drawn] };
  const placesOf = (seed: number) => [0, 1, 3].map((won) => usualStep(wide, { seed, won })?.map ?? "");
  const all = Array.from({ length: 12 }, (_, seed) => placesOf(seed));
  for (const places of all) assert.deepEqual([...places].sort(), [...maps].sort());
  assert.ok(new Set(all.map((places) => places.join())).size > 3);
  assert.deepEqual(placesOf(4), placesOf(4));
  // Where there is nothing to draw everything stays as it is written
  assert.equal(usualStep(wide, { seed: 1, won: 2 })?.map, "ring");
  assert.equal(usualStep(def, { seed: 1, won: 0 }), def.steps[0]);
});
