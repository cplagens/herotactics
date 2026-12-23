import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands, revealsNothing } from "../../../src/core/apply.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import { buildRefusal, freeSlots, militiaOf } from "../../../src/core/world/city.ts";
import { purseOf } from "../../../src/core/world/economy.ts";
import { marchOf } from "../../../src/core/world/move.ts";
import type { City } from "../../../src/core/world/state.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, go, heroOf, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const home = fromOffset(1, 2);
const endDay = { type: "endDay" } as const;
const build = (building: string): Command => ({ type: "build", city: home, building });
const recruit = (unit: string): Command => ({ type: "recruit", city: home, unit });
const cityOf = (state: GameState): City => {
  const [city] = worldOf(state).cities;
  assert.ok(city);
  return city;
};
const withPurse = (state: GameState, purse: Record<string, number>): GameState => ({
  ...state,
  world: { ...worldOf(state), purses: { ...worldOf(state).purses, amber: purse } },
});

test("a building costs at once, takes its days and then brings income from its first morning", () => {
  const begun = act(yard(), build("smelter"));
  assert.deepEqual(begun.events, [{ type: "buildingBegun", faction: "amber", building: "smelter", days: 2 }]);
  assert.deepEqual(purseOf(worldOf(begun.state), "amber"), { credits: 20, parts: 1 });
  assert.equal(revealsNothing(begun.events), true);
  const next = act(begun.state, endDay).state;
  assert.deepEqual(cityOf(next).site, { building: "smelter", days: 1 });
  const done = act(next, endDay);
  assert.deepEqual(done.events[1], { type: "buildingFinished", faction: "amber", building: "smelter" });
  assert.deepEqual([cityOf(done.state).buildings, cityOf(done.state).site], [["berths", "smelter"], null]);
  // 1 part from the city each day, 3 from the smelter today
  assert.equal(purseOf(worldOf(done.state), "amber").parts, 6);
});

test("why something cannot be built", () => {
  const start = yard();
  assert.equal(refused(start, build("berths")), "alreadyBuilt");
  assert.equal(refused(start, build("clinic")), "needsOther");
  assert.equal(refused(start, build("tower")), "tooPoor");
  assert.equal(refused(start, build("smithy")), "notOffered");
  assert.equal(refused(start, { type: "build", city: fromOffset(0, 0), building: "smelter" }), "noCity");
  const busy = act(start, build("smelter")).state;
  assert.equal(refused(withPurse(busy, { credits: 200 }), build("tower")), "siteBusy");
  const [city] = worldOf(start).cities;
  const small = { ...start, world: { ...worldOf(start), cities: [{ ...(city as City), slots: 1 }] } };
  assert.equal(refused(small, build("smelter")), "noSlot");
});

test("a squad joins the hero in the city, one a day and six at most", () => {
  const start = yard();
  const { state, events } = act(start, recruit("welder"));
  assert.deepEqual(events, [{ type: "squadRecruited", faction: "amber", hero: FOREMAN, unit: "welder" }]);
  assert.deepEqual(
    heroOf(state).squads.map(({ unit }) => unit),
    ["welder", "slinger", "welder"],
  );
  assert.equal(new Set([FOREMAN, ...heroOf(state).squads.map(({ id }) => id)]).size, 4);
  assert.equal(purseOf(worldOf(state), "amber").credits, 12);
  assert.equal(refused(state, recruit("welder")), "soldOut");
  assert.equal(refused(act(state, endDay).state, recruit("welder")), null);
  assert.equal(refused(start, recruit("slinger")), "notOffered");
  assert.equal(refused(withPurse(start, {}), recruit("welder")), "tooPoor");
  assert.equal(refused(act(start, go(start, 2, 2)).state, recruit("welder")), "noHeroHere");
  const [squad] = heroOf(start).squads;
  assert.ok(squad);
  const full = withHero(start, {
    squads: Array.from({ length: 6 }, (_, at) => ({ ...squad, id: `f${at}` })),
  });
  assert.equal(refused(full, recruit("welder")), "armyFull");
});

test("a squad can be sent away", () => {
  const start = yard();
  const [squad] = heroOf(start).squads;
  const { state } = act(start, { type: "dismiss", hero: FOREMAN, squad: squad?.id ?? "" });
  assert.equal(heroOf(state).squads.length, 1);
  assert.equal(refused(state, { type: "dismiss", hero: FOREMAN, squad: squad?.id ?? "" }), "noSquad");
});

test("rest in an own city heals, a clinic faster, and it speeds heroes up", () => {
  const hurt = (state: GameState) =>
    withHero(state, { health: 1, squads: [{ id: "w", unit: "welder", health: 1, experience: 0 }] });
  const morning = act(hurt(yard()), endDay).state;
  assert.deepEqual([heroOf(morning).health, heroOf(morning).squads[0]?.health], [10, 8]);
  const outside = act(hurt(withHero(yard(), { hex: fromOffset(1, 3) })), endDay).state;
  assert.equal(heroOf(outside).squads[0]?.health, 1);
  const start = hurt(yard());
  const [city] = worldOf(start).cities;
  const clinic = { ...(city as City), buildings: ["berths", "clinic"] };
  const better = act({ ...start, world: { ...worldOf(start), cities: [clinic] } }, endDay).state;
  assert.equal(heroOf(better).squads[0]?.health, 18);
  assert.deepEqual([marchOf(mini, worldOf(better), heroOf(better)), heroOf(better).moves], [7, 7]);
});

test("legal commands offer what the city can do, and all are accepted", () => {
  const start = yard();
  const legal = legalCommands(mini, start, "amber").filter(({ type }) => type !== "moveHero");
  assert.deepEqual(
    legal.map(({ type }) => type),
    ["build", "recruit", "dismiss", "dismiss", "trade", "endDay"],
  );
  for (const command of legal) act(start, command);
});

test("others see a city, but not what goes on inside", () => {
  const both = yard({ amber: "human", violet: "human" });
  const spy = withHero(act(both, build("smelter")).state, { hex: fromOffset(2, 3) }, "s4");
  const seen = worldOf(viewFor(mini, spy, "violet")).cities.find(({ faction }) => faction === "amber");
  assert.deepEqual([seen?.site, seen?.buildings], [null, []]);
});

test("a building may name who keeps watch instead of the first unit it offers", () => {
  const city = { ...cityOf(yard()), buildings: ["berths", "smelter", "tower"] };
  assert.deepEqual(militiaOf(mini, city, 0), ["welder", "welder", "launcher"]);
  const buildings = mini.buildings.map((plan) =>
    plan.id === "tower" ? { ...plan, militia: "slinger" } : plan,
  );
  assert.deepEqual(militiaOf({ ...mini, buildings }, city, 0), ["welder", "welder", "slinger"]);
});

test("a building can grow out of another: it needs no slot, and only one can grow out of each", () => {
  const extension = { faction: "amber", branch: "military", cost: {}, days: 1, extends: "berths" } as const;
  const rules = {
    ...mini,
    buildings: [
      ...mini.buildings,
      { ...extension, id: "drydock", recruits: ["launcher"] },
      { ...extension, id: "airlock", recruits: ["medic"] },
      { ...extension, id: "chimney", extends: "smelter" },
    ],
  };
  const world = worldOf(yard());
  const full = { ...cityOf(yard()), slots: 1 };
  const refusal = (city: City, id: string) => buildRefusal(rules, world, city, id);
  assert.deepEqual([refusal(full, "smelter"), refusal(full, "drydock")], ["noSlot", null]);
  assert.equal(refusal(full, "chimney"), "needsOther");
  const site = { building: "drydock", days: 1 };
  assert.deepEqual([freeSlots(rules, full), freeSlots(rules, { ...full, site })], [0, 0]);
  const grown = { ...full, buildings: ["berths", "drydock"] };
  assert.deepEqual([freeSlots(rules, grown), refusal(grown, "airlock")], [0, "otherChosen"]);
  // It makes an army better, not the watch
  assert.deepEqual(militiaOf(rules, grown, 0), ["welder", "welder"]);
});
