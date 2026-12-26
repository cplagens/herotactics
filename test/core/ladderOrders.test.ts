// Which order each side brings into a battle of a ladder (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, startLadder } from "../../src/core/ladder.ts";
import { ladderBattle } from "../../src/core/ladderBattle.ts";
import { freeBattle, readFreeChoice } from "../../src/core/ladderFree.ts";
import { orderChoice, takeOrder } from "../../src/core/ladderOrders.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import type { LadderDef, StoryPack } from "../../src/story/types.ts";
import story from "../fixtures/stories/mini/story.ts";

const mini: StoryPack = {
  ...story,
  factions: (story as StoryPack).factions.map((faction) => ({
    ...faction,
    orders: [
      { id: "steady", use: "guard" },
      { id: "away", use: "repel", distance: 1 },
    ],
  })),
};
const def: LadderDef = { ...(findLadder(mini, "roster") as LadderDef), orders: { from: 1, choice: 2 } };
const begin = (won: number, seed = 5) => ({
  ...startLadder(def, { faction: "amber", difficulty: "normal" as const, seed }),
  won,
  squads: [{ id: "a1", unit: def.armies.amber?.[0] ?? "", experience: 0 }],
});

test("there is a choice only from a given battle on", () => {
  assert.deepEqual(orderChoice(mini, def, begin(0)), []);
  assert.throws(() => takeOrder(mini, def, begin(0), "away"));
  assert.throws(() => takeOrder(mini, def, begin(1), "nonsense"));
  const state = takeOrder(mini, def, begin(1), "away");
  assert.equal(ladderBattle(mini, def, state).battle?.calls.attacker, "away");
  // Not in a battle in which nobody could choose it
  assert.equal(ladderBattle(mini, def, { ...state, won: 0 }).battle?.calls.attacker, null);
});

test("the enemies come with any of theirs, the same one after a defeat", () => {
  const brought = (seed: number, fought: number) =>
    ladderBattle(mini, def, { ...begin(1, seed), fought }).battle?.calls.defender;
  const all = new Set(Array.from({ length: 12 }, (_, seed) => brought(seed, 1)));
  assert.deepEqual([...all].sort(), ["away", "steady"]);
  for (const seed of [1, 2, 3]) assert.equal(brought(seed, 1), brought(seed, 2));
});

test("what is stored is only kept if the faction still has it", () => {
  const read = (order: string) => readLadder(mini, def, { ...begin(1), order })?.order;
  assert.equal(read("away"), "away");
  assert.equal(read("gone"), undefined);
  const free = { ...def, free: [{ id: "pair", squads: [{ role: 0, rank: 1 }] }] };
  const choice = readFreeChoice(mini, free, { own: "amber", size: "pair", order: "away" });
  assert.equal(freeBattle(mini, free, choice, 1).battle?.calls.attacker, "away");
  assert.equal(readFreeChoice(mini, free, { own: "amber", order: 7 }).order, undefined);
});
