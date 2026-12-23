// On the yard of `mini`, with a cycle that this story does not have: from day 3 on, every 5 days for 2 days.
import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../../../src/core/apply.ts";
import type { GameEvent } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import { levelOn, phaseOn } from "../../../src/core/modules/terrainCycle.ts";
import type { Rules } from "../../../src/core/rules.ts";
import type { GameState } from "../../../src/core/state.ts";
import { daysOnWay, heroPath } from "../../../src/core/world/move.ts";
import { fieldAt } from "../../../src/core/world/state.ts";
import type { TerrainCycleDef } from "../../../src/story/types.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { heroOf, withHero, worldOf, yard } from "../../fixtures/world.ts";

const cycle: TerrainCycleDef = {
  ...{ module: "terrainCycle", first: 3, every: 5, days: 2 },
  ...{ height: 0, to: { deck: "rubble" }, harm: 20 },
};
const rules: Rules = { ...mini, modules: [cycle] };

function sleep(state: GameState, nights: number): { state: GameState; events: readonly GameEvent[] } {
  let last: { state: GameState; events: readonly GameEvent[] } = { state, events: [] };
  for (let night = 0; night < nights; night++) {
    const result = apply(rules, last.state, { type: "endDay" });
    assert.ok(result.ok);
    last = result;
  }
  return last;
}
const terrainAt = (state: GameState, column: number, row: number) =>
  fieldAt(rules, worldOf(state), fromOffset(column, row))?.terrain;
const told = (events: readonly GameEvent[]) =>
  events.filter(({ type }) => type === "groundChanged" || type === "groundHurt");

test("the calendar: when it begins, how long it lasts, how high it reaches", () => {
  const days = (def: TerrainCycleDef, count: number) =>
    Array.from({ length: count }, (_, index) => levelOn(def, index + 1));
  assert.deepEqual(days(cycle, 9), [null, null, 0, 0, null, null, null, 0, 0]);
  const rising = { ...cycle, every: 3, days: 1, rise: 2, most: 1 };
  assert.deepEqual(
    [3, 6, 9, 12, 15, 18, 21].map((day) => levelOn(rising, day)),
    [0, 0, 1, 1, 1, 1, 1],
  );
  assert.deepEqual(phaseOn(cycle, 1), { on: false, days: 2, level: 0 });
  assert.deepEqual(phaseOn(cycle, 3), { on: true, days: 2, level: 0 });
  assert.deepEqual(phaseOn(cycle, 4), { on: true, days: 1, level: 0 });
  assert.deepEqual(phaseOn(rising, 7), { on: false, days: 2, level: 1 });
});

test("low ground changes and changes back, high ground stays", () => {
  const dry = sleep(yard({ amber: "human" }, rules), 1);
  assert.deepEqual([terrainAt(dry.state, 2, 4), told(dry.events)], ["deck", []]);
  const wet = sleep(dry.state, 1);
  assert.deepEqual(told(wet.events), [{ type: "groundChanged", faction: "amber", begins: true }]);
  // 5, 2 lies on height 1
  assert.deepEqual([terrainAt(wet.state, 2, 4), terrainAt(wet.state, 5, 2)], ["rubble", "deck"]);
  assert.deepEqual(told(sleep(wet.state, 1).events), []);
  const back = sleep(wet.state, 2);
  assert.deepEqual(told(back.events), [{ type: "groundChanged", faction: "amber", begins: false }]);
  assert.equal(terrainAt(back.state, 2, 4), "deck");
});

test("harms whoever is not at home there, but never takes the last point", () => {
  const outside = withHero(yard({ amber: "human" }, rules), {
    hex: fromOffset(2, 4),
    squads: [
      { id: "a", unit: "welder", health: 20, experience: 0 },
      { id: "b", unit: "welder", health: 2, experience: 0 },
      // Has a cost of its own for rubble
      { id: "c", unit: "slinger", health: 12, experience: 0 },
    ],
  });
  const { state, events } = sleep(outside, 2);
  const { health, squads } = heroOf(state);
  // A fifth of 24 and of 20, rounded up
  assert.deepEqual([health, squads.map((squad) => squad.health)], [19, [16, 1, 12]]);
  assert.equal(told(events).at(-1)?.type, "groundHurt");
  // An own city protects
  assert.equal(heroOf(sleep(yard({ amber: "human" }, rules), 2).state).health, 24);
  // High ground too
  const above = sleep(withHero(outside, { hex: fromOffset(5, 2) }), 2);
  assert.equal(heroOf(above.state).health, 24);
});

test("a way of several days counts with the ground of each day", () => {
  const before = withHero(sleep(yard({ amber: "human" }, rules), 1).state, {
    hex: fromOffset(0, 4),
    moves: 2,
  });
  const [world, hero] = [worldOf(before), heroOf(before)];
  const path = heroPath(rules, world, hero, fromOffset(2, 0));
  assert.ok(path);
  // Two hexes today; tomorrow each costs 2 instead of 1, so 6 points last for three
  const dry = daysOnWay(mini, world, hero, path.hexes);
  const wet = daysOnWay(rules, world, hero, path.hexes);
  assert.deepEqual(dry, [0, 0, 0, 1, 1]);
  assert.deepEqual(wet, [0, 0, 0, 1, 1]);
  const slow = { ...hero, moves: 0 };
  assert.deepEqual(daysOnWay(mini, world, slow, path.hexes), [0, 1, 1, 1, 1]);
  assert.deepEqual(daysOnWay(rules, world, slow, path.hexes), [0, 1, 1, 1, 2]);
});
