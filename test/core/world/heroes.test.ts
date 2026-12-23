import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands, revealsNothing } from "../../../src/core/apply.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor } from "../../../src/core/visibility.ts";
import { purseOf } from "../../../src/core/world/economy.ts";
import type { ArmySquad } from "../../../src/core/world/state.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, go, heroOf, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const home = fromOffset(1, 2);
const hire: Command = { type: "hireHero", city: home, hero: "welderchief" };
const withCredits = (state: GameState, credits: number): GameState => ({
  ...state,
  world: { ...worldOf(state), purses: { ...worldOf(state).purses, amber: { credits } } },
});
/** The foreman has made room in the city. */
const free = () => withCredits(withHero(yard(), { hex: fromOffset(1, 3) }), 50);
const squad = (id: string): ArmySquad => ({ id, unit: "welder", health: 5, experience: 7 });

test("another hero enters service in a city, without squads, and sets out the next day", () => {
  const { state, events } = act(free(), hire);
  const [event] = events;
  assert.ok(event?.type === "heroHired");
  const hero = heroOf(state, event.hero);
  assert.deepEqual([hero.unit, hero.hex, hero.moves, hero.squads.length], ["welderchief", home, 0, 0]);
  assert.equal(purseOf(worldOf(state), "amber").credits, 10);
  assert.notEqual(hero.id, FOREMAN);
  assert.equal(heroOf(act(state, { type: "endDay" }).state, hero.id).moves, 7);
  // From now on squads can be hired for them
  assert.equal(refused(state, { type: "recruit", city: home, unit: "welder" }), null);
  assert.deepEqual(eventsFor(mini, state, events, "violet"), []);
});

test("why nobody can be hired", () => {
  assert.equal(refused(withCredits(yard(), 50), hire), "heroInTheWay");
  assert.equal(refused(withCredits(free(), 39), hire), "tooPoor");
  assert.equal(refused(free(), { ...hire, hero: "foreman" }), "notOffered");
  assert.equal(refused(free(), { ...hire, hero: "pilot" }), "notOffered");
  assert.equal(refused(free(), { ...hire, city: fromOffset(0, 0) }), "noCity");
  const { state } = act(free(), hire);
  assert.equal(refused(withCredits(state, 90), hire), "notOffered");
  // Whoever is on the way back is still in service
  const world = worldOf(state);
  const [first, second] = world.heroes;
  assert.ok(first && second);
  const away = { ...world, heroes: [first], away: [{ hero: second, days: 3 }] };
  assert.equal(refused(withCredits({ ...state, world: away }, 90), hire), "notOffered");
});

test("squads change over between neighbours, with their wounds and experience", () => {
  const { state } = act(withHero(free(), { squads: [squad("a"), squad("b")] }), hire);
  const other = worldOf(state).heroes[1]?.id ?? "";
  const give: Command = { type: "handOver", hero: FOREMAN, squad: "a", to: other };
  const done = act(state, give);
  assert.deepEqual(heroOf(done.state).squads, [squad("b")]);
  assert.deepEqual(heroOf(done.state, other).squads, [squad("a")]);
  assert.equal(revealsNothing(done.events), true);
  assert.equal(refused(done.state, give), "noSquad");
  assert.equal(refused(state, { ...give, to: FOREMAN }), "noHero");
  const full = withHero(state, { squads: ["1", "2", "3", "4", "5", "6"].map(squad) }, other);
  assert.equal(refused(full, give), "armyFull");
  const far = act(state, go(state, 1, 5)).state;
  assert.equal(refused(far, give), "outOfRange");
});

test("legal commands offer both, and all are accepted", () => {
  const start = free();
  assert.ok(legalCommands(mini, start, "amber").some(({ type }) => type === "hireHero"));
  const { state } = act(start, hire);
  const given = legalCommands(mini, state, "amber").filter(({ type }) => type === "handOver");
  assert.equal(given.length, heroOf(state).squads.length);
  for (const command of given) act(state, command);
});
