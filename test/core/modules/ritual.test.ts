// The rule module "ritual" on the yard: whoever holds the vault at 7, 4 for two mornings after the first one has won.
import assert from "node:assert/strict";
import { test } from "node:test";
import { planWorld } from "../../../src/ai/strategy/play.ts";
import { ritualWorth } from "../../../src/ai/strategy/ritual.ts";
import { activeFaction, apply } from "../../../src/core/apply.ts";
import { ritualLeft } from "../../../src/core/modules/ritual.ts";
import type { Rules } from "../../../src/core/rules.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor, viewFor } from "../../../src/core/visibility.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { worldOf, yard } from "../../fixtures/world.ts";

const rules: Rules = {
  ...mini,
  modules: [{ module: "ritual", outposts: ["vault"], hold: 1, days: 2 }],
};
const owned = (state: GameState, owner: string | null): GameState => {
  const outposts = worldOf(state).outposts.map((one) => (one.outpost === "vault" ? { ...one, owner } : one));
  return { ...state, world: { ...worldOf(state), outposts } };
};
/** A day later, and it is the turn of amber again. */
function nextDay(start: GameState) {
  let state = start;
  const events = [];
  do {
    const result = apply(rules, state, { type: "endDay" });
    assert.ok(result.ok);
    state = result.state;
    events.push(...result.events);
  } while (activeFaction(state) === "violet");
  return { state, types: events.map(({ type }) => type), events };
}
const start = () => owned(yard({ amber: "human", violet: "ai" }, rules), "amber");
const leftOf = (state: GameState) => ritualLeft(rules, worldOf(state), "amber");

test("whoever holds the places long enough wins, and everyone hears that it has begun", () => {
  assert.equal(leftOf(start()), null);
  const first = nextDay(start());
  assert.equal(leftOf(first.state), 2);
  assert.ok(eventsFor(rules, first.state, first.events, "violet").some(({ type }) => type === "ritualBegun"));
  const second = nextDay(first.state);
  assert.equal(leftOf(second.state), 1);
  const third = nextDay(second.state);
  assert.ok(third.types.includes("gameWon"));
  assert.equal(worldOf(third.state).winner, "amber");
  assert.equal(activeFaction(third.state), null);
});

test("a running ritual shows everyone its places, even where nobody has been", () => {
  const ownerSeen = (state: GameState) =>
    viewFor(rules, state, "violet").world?.outposts.find(({ outpost }) => outpost === "vault")?.owner;
  const blind = start();
  const hidden = { ...blind, world: { ...worldOf(blind), explored: {}, remembered: {} } };
  assert.equal(ownerSeen(hidden), undefined);
  assert.equal(ownerSeen(nextDay(hidden).state), "amber");
});

test("whoever has lost a place on their next morning begins anew", () => {
  const running = nextDay(start()).state;
  const back = nextDay(owned(owned(running, "violet"), "amber")).state;
  assert.equal(leftOf(back), 1);
  const broken = nextDay(owned(running, null));
  assert.ok(broken.types.includes("ritualBroken"));
  assert.equal(leftOf(broken.state), null);
  assert.equal(leftOf(nextDay(owned(broken.state, "amber")).state), 2);
});

test("the AI wants the places, most of all to stop somebody, and ends a treaty for it", () => {
  const running = nextDay(start()).state;
  const worth = (state: GameState) => {
    const world = worldOf(state);
    const vault = world.outposts.find(({ outpost }) => outpost === "vault");
    assert.ok(vault);
    return ritualWorth(rules, world, "violet", vault);
  };
  assert.ok(worth(owned(running, null)) > 0);
  assert.ok(worth(running) > worth(owned(running, null)));
  const treaty = { between: ["amber", "violet"], kind: "truce", since: 1, until: 11 } as const;
  const theirs = { ...running, world: { ...worldOf(running), turn: "violet", treaties: [treaty] } };
  const { command } = planWorld(rules, viewFor(rules, theirs, "violet"));
  assert.deepEqual(command, { type: "breakTreaty", with: "amber" });
});
