// Dealers and tribute on the yard: amber begins with 20 credits and 3 parts; parts are for building, credits are money.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shop } from "../../../src/ai/strategy/shop.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor, viewFor } from "../../../src/core/visibility.ts";
import { attitudeOf } from "../../../src/core/world/attitude.ts";
import { giftOf, MOST_GIFT } from "../../../src/core/world/diplomacy.ts";
import { purseOf } from "../../../src/core/world/economy.ts";
import { rateOf } from "../../../src/core/world/trade.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, refused, worldOf, yard } from "../../fixtures/world.ts";

const open = () => yard({ amber: "human", violet: "human" });
const withPurse = (state: GameState, amber: Record<string, number>): GameState => ({
  ...state,
  world: { ...worldOf(state), purses: { ...worldOf(state).purses, amber } },
});
const trade = (resource: string, amount: number) => ({ type: "trade", resource, amount }) as const;
const pay = (amount: number) => ({ type: "payTribute", to: "violet", amount }) as const;

test("one buys for three times the worth and sells for a third of it", () => {
  const start = withPurse(open(), { credits: 100, parts: 5 });
  const bought = act(start, trade("parts", 2));
  assert.deepEqual(purseOf(worldOf(bought.state), "amber"), { credits: 40, parts: 7 });
  assert.deepEqual(bought.events, [{ type: "traded", faction: "amber", deal: { credits: -60, parts: 2 } }]);
  const sold = act(start, trade("parts", -5)).state;
  assert.deepEqual(purseOf(worldOf(sold), "amber"), { credits: 116, parts: 0 });
  assert.equal(refused(start, trade("parts", 4)), "tooPoor");
  assert.equal(refused(start, trade("parts", -6)), "tooPoor");
  for (const [resource, amount] of [
    ["credits", 1],
    ["gravel", 1],
    ["parts", 0],
    ["parts", 0.5],
  ] as const)
    assert.equal(refused(start, trade(resource, amount)), "notOffered");
});

test("a treaty and a gift for trading make it cheaper, a lost home impossible", () => {
  const world = worldOf(open());
  const treaty = { between: ["amber", "violet"], kind: "truce", since: 1, until: 11 } as const;
  assert.equal(rateOf(mini, world, "amber"), 300);
  assert.equal(rateOf(mini, { ...world, treaties: [treaty] }, "amber"), 250);
  const factions = mini.factions.map((one) => ({ ...one, trade: 80 }));
  assert.equal(rateOf({ ...mini, factions }, world, "amber"), 220);
  const homeless = { ...open(), world: { ...world, cities: [] } };
  assert.equal(refused(homeless, trade("parts", 1)), "noCity");
});

test("tribute changes the purses at once, and an opinion that fades", () => {
  const start = withPurse(open(), { credits: 1000 });
  const before = purseOf(worldOf(start), "violet").credits ?? 0;
  const { state, events } = act(start, pay(100));
  assert.equal(purseOf(worldOf(state), "amber").credits, 900);
  assert.equal(purseOf(worldOf(state), "violet").credits, before + 100);
  assert.equal(eventsFor(mini, state, events, "violet").length, 1);
  const known = worldOf(viewFor(mini, state, "violet"));
  const gift = attitudeOf(mini, known, "violet", "amber").reasons.find(({ reason }) => reason === "gift");
  assert.equal(gift?.amount, 10);
  assert.equal(giftOf({ ...worldOf(state), day: 4 }, "amber", "violet"), 4);
  assert.equal(giftOf({ ...worldOf(state), day: 9 }, "amber", "violet"), 0);
  const most = act(act(state, pay(400)).state, pay(400)).state;
  assert.equal(giftOf(worldOf(most), "amber", "violet"), MOST_GIFT);
  assert.equal(refused(start, pay(5)), "notOffered");
  assert.equal(refused(start, pay(2000)), "tooPoor");
  assert.equal(refused(start, { type: "payTribute", to: "amber", amount: 50 }), "nobodyThere");
});

test("the AI buys only what is missing for something it can then pay for", () => {
  // The smelter costs 2 parts
  const ask = (purse: Record<string, number>) => shop(mini, worldOf(withPurse(open(), purse)));
  assert.deepEqual(ask({ credits: 200, parts: 0 }), trade("parts", 2));
  assert.equal(ask({ credits: 40, parts: 0 }), null);
});
