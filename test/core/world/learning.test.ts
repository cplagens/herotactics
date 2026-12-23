import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands } from "../../../src/core/apply.ts";
import type { GameState } from "../../../src/core/state.ts";
import { purseOf } from "../../../src/core/world/economy.ts";
import { experienceFor, levelOf, skillOffers } from "../../../src/core/world/learning.ts";
import { inSight } from "../../../src/core/world/sight.ts";
import type { ArmySquad, Hero } from "../../../src/core/world/state.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, go, heroOf, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const endDay = { type: "endDay" } as const;
const offers = (state: GameState) => skillOffers(mini, heroOf(state)).map(({ id }) => id);
const learn = (skill: string) => ({ type: "learn", hero: FOREMAN, skill }) as const;
const welder = (change: Partial<ArmySquad>): ArmySquad => ({
  ...{ id: "w", unit: "welder", health: 20, experience: 0 },
  ...change,
});

test("each level takes longer than the one before", () => {
  assert.deepEqual([1, 2, 3, 4].map(experienceFor), [0, 50, 150, 300]);
  assert.deepEqual(
    [0, 49, 50, 149, 150, 1000].map((experience) => levelOf({ experience })),
    [1, 1, 2, 2, 3, 6],
  );
});

test("each new level offers the next step of two paths, without chance", () => {
  assert.deepEqual(offers(yard()), []);
  const wise = withHero(yard(), { experience: experienceFor(4) });
  assert.deepEqual(offers(wise), ["plating", "boots"]);
  const second = act(wise, learn("plating")).state;
  assert.deepEqual(offers(second), ["drills", "battery"]);
  assert.equal(refused(second, learn("boots")), "notOffered");
  const third = act(second, learn("drills")).state;
  // The path of war is used up, so nothing has to be left out
  assert.deepEqual(offers(third), ["battery", "boots"]);
  const all = act(third, learn("boots"));
  assert.deepEqual(all.events, [
    { type: "skillLearned", faction: "amber", hero: FOREMAN, unit: "foreman", skill: "boots" },
  ]);
  assert.deepEqual(offers(all.state), []);
  assert.equal(refused(all.state, learn("battery")), "notOffered");
});

test("a rule for everyone: what can be learned is a legal command", () => {
  const legal = legalCommands(mini, withHero(yard(), { experience: 50 }), "amber");
  assert.equal(legal.filter(({ type }) => type === "learn").length, 2);
});

test("skills of the world: march, sight, income, healing", () => {
  const skilled = (skills: string[], change: Partial<Hero> = {}) => withHero(yard(), { skills, ...change });
  assert.equal(heroOf(act(skilled(["boots"]), endDay).state).moves, 8);
  const seen = (state: GameState) => inSight(mini, worldOf(state), "amber").size;
  assert.ok(seen(skilled(["scanner"], { hex: { q: 2, r: 4 } })) > seen(skilled([], { hex: { q: 2, r: 4 } })));
  assert.equal(purseOf(worldOf(act(skilled(["scanner"]), endDay).state), "amber").parts, 5);
  // Outside of the city: a tenth of 24 and of 20, rounded up
  const camp = skilled(["rations"], { hex: { q: 0, r: 4 }, health: 10, squads: [welder({ health: 10 })] });
  const { health, squads } = heroOf(act(camp, endDay).state);
  assert.deepEqual([health, squads[0]?.health], [13, 12]);
});

test("skills of war and magic count from the start of a battle", () => {
  const state = withHero(yard(), { skills: ["plating", "battery"] });
  const { battle } = act(state, go(state, 0, 5)).state;
  assert.ok(battle);
  assert.deepEqual(
    battle.squads.map(({ side, shield, power }) => [side, shield, power]),
    [
      ["attacker", 2, 4],
      ["attacker", 2, 0],
      ["attacker", 2, 0],
      ["defender", 0, 0],
      ["defender", 0, 0],
    ],
  );
});

test("whoever still stands learns from every enemy that was routed", () => {
  const start = withHero(yard(), { skills: ["drills"], experience: 40 });
  const fight = act(start, go(start, 0, 5)).state;
  assert.ok(fight.battle);
  // As if the battle had gone like this: everything routed but the first two of the attackers
  const squads = fight.battle.squads.map((squad, index) => ({ ...squad, health: index < 2 ? 9 : 0 }));
  const won: GameState = { ...fight, battle: { ...fight.battle, squads, winner: "attacker" } };
  const { state, events } = act(won, { type: "closeBattle" });
  const hero = heroOf(state);
  // Welders 20 and slingers 12; squads learn half as much again
  assert.deepEqual([hero.experience, hero.squads.map((one) => one.experience)], [72, [48, 0]]);
  assert.deepEqual(events[1], {
    ...{ type: "experienceGained", faction: "amber", hero: FOREMAN, unit: "foreman" },
    ...{ amount: 32, level: 2 },
  });
});

test("a squad with enough experience becomes something better in a city that has it", () => {
  const evolve = { type: "evolve", hero: FOREMAN, squad: "w", unit: "launcher" } as const;
  const ready = withHero(yard(), { squads: [welder({ experience: 30, health: 15 })] });
  assert.equal(refused(ready, evolve), "needsOther");
  const world = worldOf(ready);
  const cities = world.cities.map((city) => ({ ...city, buildings: ["berths", "tower"] }));
  const city: GameState = { ...ready, world: { ...world, cities } };
  const { state, events } = act(city, evolve);
  assert.equal(events[0]?.type, "squadEvolved");
  // The wounds stay: 5 of 20 are missing, so 5 of 12 as well
  assert.deepEqual(heroOf(state).squads, [{ id: "w", unit: "launcher", health: 7, experience: 0 }]);
  // The price is what the new one costs more: 14 − 8 credits and 1 part
  assert.deepEqual(purseOf(worldOf(state), "amber"), { credits: 14, parts: 2 });
  assert.ok(legalCommands(mini, city, "amber").some(({ type }) => type === "evolve"));

  assert.equal(refused(withHero(city, { squads: [welder({ experience: 29 })] }), evolve), "notReady");
  assert.equal(refused(withHero(city, { hex: { q: 0, r: 3 } }), evolve), "notInCity");
  assert.equal(refused(city, { ...evolve, unit: "medic" }), "notOffered");
  assert.equal(refused(city, { ...evolve, squad: "x" }), "noSquad");
});
