// On the yard of `mini`, with a cycle from day 3 on, every 5 days for 2 days: something appears on day 5 and is gone
// on day 8.
import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../../../src/core/apply.ts";
import type { GameEvent } from "../../../src/core/commands.ts";
import { distance, hexKey, sameHex } from "../../../src/core/hex.ts";
import type { Rules } from "../../../src/core/rules.ts";
import type { GameState } from "../../../src/core/state.ts";
import { originalFields } from "../../../src/core/world/state.ts";
import type { ModuleDef } from "../../../src/story/types.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { worldOf, yard } from "../../fixtures/world.ts";

const modules: ModuleDef[] = [
  {
    ...{ module: "terrainCycle", first: 3, every: 5, days: 2 },
    ...{ height: 0, to: { deck: "rubble" }, harm: 0 },
  },
  {
    ...{ module: "neutralSpawns", count: 3, guarded: 1, finds: ["crate", "pod"], faction: "strays" },
    armies: [["slinger"], ["welder", "slinger"]],
    reward: { credits: 3 },
  },
];
const rules: Rules = { ...mini, modules };

function until(day: number, seed = 1): { state: GameState; events: readonly GameEvent[] } {
  let state: GameState = { ...yard({ amber: "human" }, rules), random: [seed, 2, 3, 4] };
  let events: readonly GameEvent[] = [];
  while (worldOf(state).day < day) {
    const result = apply(rules, state, { type: "endDay" });
    assert.ok(result.ok);
    ({ state, events } = result);
  }
  return { state, events };
}
const spawned = (state: GameState) => worldOf(state).finds.filter(({ passing }) => passing);
const armies = (state: GameState) =>
  worldOf(state)
    .guards.filter(({ hex }) => spawned(state).some((find) => sameHex(find.hex, hex)))
    .map(({ squads, reward }) => [squads.map(({ unit }) => unit), reward]);

test("appears when the ground changes back, partly guarded, and is told", () => {
  assert.deepEqual(spawned(until(4).state), []);
  const { state, events } = until(5);
  assert.equal(spawned(state).length, 3);
  assert.deepEqual(armies(state), [[["slinger"], { credits: 3 }]]);
  assert.ok(events.some(({ type }) => type === "findsAppeared"));
  assert.ok(!until(6).events.some(({ type }) => type === "findsAppeared"));
  const ids = [...worldOf(state).finds, ...worldOf(state).guards, ...worldOf(state).heroes].map(
    ({ id }) => id,
  );
  assert.equal(new Set(ids).size, ids.length);
});

test("only on ground that had changed, apart from each other and from cities", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const world = worldOf(until(5, seed).state);
    const places = world.finds.filter(({ passing }) => passing).map(({ hex }) => hex);
    for (const [index, hex] of places.entries()) {
      const field = originalFields(rules, world).get(hexKey(hex));
      assert.deepEqual([field?.height, field?.terrain], [0, "deck"]);
      assert.ok(world.cities.every((city) => distance(city.hex, hex) >= 4));
      assert.ok(places.slice(index + 1).every((other) => distance(other, hex) >= 3));
      assert.ok(!world.outposts.some((outpost) => sameHex(outpost.hex, hex)));
    }
  }
});

test("the next cycle takes them away with their guards, and the next ones are stronger", () => {
  const before = until(7).state;
  const after = until(8).state;
  assert.equal(spawned(before).length, 3);
  assert.deepEqual(spawned(after), []);
  // What the map had from the start stays
  assert.deepEqual([worldOf(after).finds.length, worldOf(after).guards.length], [2, 1]);
  const again = until(10).state;
  assert.deepEqual(armies(again), [[["welder", "slinger"], { credits: 3 }]]);
  assert.deepEqual(armies(until(15).state), armies(again));
});

test("the same random numbers lead to the same places, others to others", () => {
  assert.deepEqual(until(5).state, until(5).state);
  const places = (seed: number) => spawned(until(5, seed).state).map(({ hex }) => hexKey(hex));
  assert.notDeepEqual(places(1), places(2));
});
