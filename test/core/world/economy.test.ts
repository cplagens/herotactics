import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import { balanceOf, purseOf } from "../../../src/core/world/economy.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, go, heroOf, withHero, worldOf, yard } from "../../fixtures/world.ts";

const endDay = { type: "endDay" } as const;
const purse = (state: GameState, faction = "amber") => purseOf(worldOf(state), faction);

test("a day brings the income of cities and outposts, minus upkeep", () => {
  const start = yard();
  // City 10 credits and 1 part, welders eat 3 credits
  assert.deepEqual(balanceOf(mini, worldOf(start), "amber"), { credits: 7, parts: 1 });
  const { state, events } = act(start, endDay);
  assert.deepEqual(purse(state), { credits: 27, parts: 4 });
  assert.deepEqual(events[1], { type: "supplied", faction: "amber", balance: { credits: 7, parts: 1 } });
  const richer = act(state, go(state, 2, 5)).state;
  assert.deepEqual(purse(act(richer, endDay).state), { credits: 34, parts: 7 });
});

test("on the first day nobody gets anything, whoever begins", () => {
  const second = act(yard({ amber: "human", violet: "human" }), endDay).state;
  assert.deepEqual(purse(second, "violet"), { credits: 20, parts: 3 });
  const amber = act(second, endDay).state;
  assert.deepEqual(purse(act(amber, endDay).state, "violet"), { credits: 29, parts: 3 });
});

test("without supplies squads that need them lose health, but never the last of it", () => {
  const welders = Array.from({ length: 6 }, (_, index) => ({
    id: `w${index}`,
    unit: "welder",
    health: 6,
    experience: 0,
  }));
  // Outside: in the city they would recover at the same time
  const outside = withHero(yard(), { hex: fromOffset(1, 3) });
  const start = withHero(outside, {
    squads: [...welders, { id: "x", unit: "slinger", health: 12, experience: 0 }],
  });
  // 20 credits, and 8 less every day
  const third = act(act(start, endDay).state, endDay).state;
  assert.deepEqual([purse(third).credits, heroOf(third).squads[0]?.health], [4, 6]);
  const { state, events } = act(third, endDay);
  assert.deepEqual(events.at(-1), { type: "supplyMissing", faction: "amber", resource: "credits" });
  assert.deepEqual(
    [purse(state).credits, heroOf(state).squads.map(({ health }) => health)],
    [0, [1, 1, 1, 1, 1, 1, 12]],
  );
  assert.equal(heroOf(act(state, endDay).state).squads[0]?.health, 1);
});

test("nobody sees what others own", () => {
  const both = yard({ amber: "human", violet: "human" });
  assert.deepEqual(Object.keys(worldOf(viewFor(mini, both, "amber")).purses), ["amber"]);
  assert.deepEqual(worldOf(both).cities[1]?.hex, fromOffset(10, 2));
});

test("the difficulty changes the income of the AI, never that of a person", () => {
  const morning = (controller: "ai" | "human", world: "easy" | "normal" | "hardest") => {
    const start = yard({ amber: controller });
    const state = { ...start, difficulty: { ...start.difficulty, world } };
    return act(state, { type: "endDay" }).events.find((event) => event.type === "supplied");
  };
  const usual = morning("ai", "normal");
  assert.deepEqual(morning("human", "easy"), usual);
  assert.deepEqual(morning("human", "hardest"), usual);
  assert.notDeepEqual(morning("ai", "easy"), usual);
  assert.notDeepEqual(morning("ai", "hardest"), usual);
});
