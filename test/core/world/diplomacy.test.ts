import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands } from "../../../src/core/apply.ts";
import { fromOffset, sameHex } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor, viewFor } from "../../../src/core/visibility.ts";
import { attitudeOf } from "../../../src/core/world/attitude.ts";
import { TRUCE, treatyOf } from "../../../src/core/world/diplomacy.ts";
import { heroPath } from "../../../src/core/world/move.ts";
import type { OfferKind } from "../../../src/core/world/state.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, go, heroOf, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const PILOT = "s4";
const endDay = { type: "endDay" } as const;
const open = () => yard({ amber: "human", violet: "human" });
const treaty = (state: GameState) => treatyOf(worldOf(state), "amber", "violet");
const offer = (kind: OfferKind) => ({ type: "offerTreaty", to: "violet", kind }) as const;
const answer = (accept: boolean) => ({ type: "answerOffer", from: "amber", accept }) as const;
const days = (start: GameState, count: number) => {
  let state = start;
  for (let turn = 0; turn < 2 * count; turn++) state = act(state, endDay).state;
  return state;
};
/** Amber has offered, violet has agreed, and it is the turn of amber again. */
const agreed = (kind: OfferKind, start = open()) =>
  act(act(act(act(start, offer(kind)).state, endDay).state, answer(true)).state, endDay).state;

test("an offer waits for the turn of the other one, and only they know of it", () => {
  const start = open();
  const offered = act(start, offer("truce"));
  assert.equal(treaty(offered.state), null);
  assert.equal(refused(offered.state, offer("truce")), "alreadyOffered");
  assert.equal(refused(offered.state, { type: "answerOffer", from: "violet", accept: true }), "noOffer");
  assert.equal(eventsFor(mini, start, offered.events, "violet").length, 1);
  const theirs = act(offered.state, endDay).state;
  assert.equal(legalCommands(mini, theirs, "violet").filter(({ type }) => type === "answerOffer").length, 2);
  const made = act(theirs, answer(true));
  assert.deepEqual(treaty(made.state), {
    between: ["amber", "violet"],
    kind: "truce",
    since: 1,
    until: 1 + TRUCE,
  });
  assert.deepEqual(worldOf(made.state).offers, []);
});

test("no answer is a refusal, and the one who has asked hears of both", () => {
  const theirs = act(act(open(), offer("peace")).state, endDay).state;
  for (const command of [answer(false), endDay]) {
    const { state, events } = act(theirs, command);
    assert.ok(eventsFor(mini, theirs, events, "amber").some(({ type }) => type === "offerRefused"));
    assert.deepEqual([treaty(state), worldOf(state).offers], [null, []]);
  }
});

test("a truce ends by itself, a peace does not", () => {
  const truce = days(agreed("truce"), TRUCE - 1);
  assert.equal(worldOf(truce).day, 1 + TRUCE);
  assert.ok(treaty(truce));
  const over = act(act(truce, endDay).state, endDay);
  assert.equal(treaty(over.state), null);
  assert.ok(over.events.some((event) => event.type === "treatyOver" && event.faction === "amber"));
  assert.equal(treaty(days(agreed("peace"), TRUCE + 3))?.kind, "peace");
});

test("with a treaty nobody attacks, enters a city or takes a place", () => {
  const near = (state: GameState) =>
    withHero(withHero(state, { hex: fromOffset(5, 4), moves: 20 }), { hex: fromOffset(5, 3) }, PILOT);
  const war = near(open());
  const peace = near(agreed("peace"));
  const wayTo = (state: GameState, column: number, row: number) =>
    heroPath(mini, worldOf(state), heroOf(state), fromOffset(column, row));
  assert.ok(wayTo(war, 5, 3));
  assert.equal(wayTo(peace, 5, 3), null);
  const path = [fromOffset(5, 4), fromOffset(5, 3)];
  assert.equal(refused(peace, { type: "moveHero", hero: "s1", path }), "noWay");
  const vault = fromOffset(7, 4);
  const owned = (state: GameState): GameState => {
    const outposts = worldOf(state).outposts.map((one) => ({ ...one, owner: "violet" }));
    return { ...state, world: { ...worldOf(state), outposts } };
  };
  const ownerAfter = (state: GameState) =>
    worldOf(act(state, go(state, 7, 4)).state).outposts.find(({ hex }) => sameHex(hex, vault))?.owner;
  assert.equal(ownerAfter(owned(war)), "amber");
  assert.equal(ownerAfter(owned(peace)), "violet");
});

test("whoever breaks a treaty says so, and the other one has a turn before it counts", () => {
  const broken = act(agreed("peace"), { type: "breakTreaty", with: "violet" });
  assert.ok(
    eventsFor(mini, broken.state, broken.events, "violet").some(({ type }) => type === "treatyBroken"),
  );
  assert.ok(treaty(broken.state));
  assert.equal(refused(broken.state, { type: "breakTreaty", with: "violet" }), "noTreaty");
  const theirs = act(broken.state, endDay).state;
  assert.ok(treaty(theirs));
  assert.equal(treaty(act(theirs, endDay).state), null);
});

test("an attitude names its reasons, and they add up", () => {
  const seenBy = (state: GameState) =>
    attitudeOf(mini, worldOf(viewFor(mini, state, "violet")), "violet", "amber");
  const amountOf = (state: GameState, wanted: string) =>
    seenBy(state).reasons.find(({ reason }) => reason === wanted)?.amount ?? 0;
  const start = open();
  const { value, reasons } = seenBy(start);
  assert.equal(
    value,
    reasons.reduce((sum, { amount }) => sum + amount, 0),
  );
  assert.deepEqual(reasons, [{ reason: "rivals", amount: -10 }]);
  // Someone much stronger beside them is a reason to talk, once they are seen
  const squads = Array.from({ length: 6 }, (_, index) => ({
    ...{ id: `y${index}`, unit: "welder", health: 20, experience: 0 },
  }));
  assert.equal(amountOf(withHero(start, { squads }), "stronger"), 0);
  assert.ok(amountOf(withHero(start, { squads, hex: fromOffset(9, 4) }), "stronger") > 0);
  const broken = act(agreed("peace"), { type: "breakTreaty", with: "violet" }).state;
  assert.equal(amountOf(broken, "broken"), -40);
  assert.equal(amountOf(days(broken, 5), "broken"), -30);
  assert.equal(amountOf(days(broken, 30), "broken"), 0);
});

test("whoever is out has no treaties any more", () => {
  const start = agreed("peace");
  const world = {
    ...worldOf(start),
    cities: worldOf(start).cities.filter(({ faction }) => faction === "amber"),
  };
  const lost = { ...start, world: { ...world, exile: { violet: 5 } } };
  const { state } = act(lost, endDay);
  assert.deepEqual(worldOf(state).factions, ["amber"]);
  assert.deepEqual(worldOf(state).treaties, []);
});

test("whoever accepts a surrender gets cities and places, and the other one is out", () => {
  const start = open();
  const outposts = worldOf(start).outposts.map((one) => ({ ...one, owner: "amber" }));
  const held = { ...start, world: { ...worldOf(start), outposts } };
  const theirs = act(act(held, offer("surrender")).state, endDay).state;
  assert.equal(worldOf(act(theirs, answer(false)).state).factions.length, 2);
  const { state, events } = act(theirs, answer(true));
  assert.deepEqual(
    events.map(({ type }) => type),
    ["surrendered", "factionFell", "gameWon"],
  );
  assert.deepEqual(eventsFor(mini, theirs, events, "amber"), events);
  const { cities, factions, winner, heroes, outposts: places } = worldOf(state);
  assert.ok(cities.every(({ faction }) => faction !== "amber"));
  assert.ok(places.every(({ owner }) => owner === "violet"));
  assert.deepEqual([factions, winner], [["violet"], "violet"]);
  assert.ok(heroes.every(({ faction }) => faction === "violet"));
});

test("one can surrender in the middle of a treaty", () => {
  assert.equal(refused(agreed("peace"), offer("surrender")), null);
  assert.equal(refused(agreed("peace"), offer("truce")), "haveTreaty");
});
