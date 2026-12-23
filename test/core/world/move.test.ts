import assert from "node:assert/strict";
import { test } from "node:test";
import { activeFaction, legalCommands, revealsNothing } from "../../../src/core/apply.ts";
import { distance, fromOffset, hexKey } from "../../../src/core/hex.ts";
import { eventsFor, viewFor } from "../../../src/core/visibility.ts";
import { daysOnWay, heroPath } from "../../../src/core/world/move.ts";
import { inSight, knownFields } from "../../../src/core/world/sight.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, go, heroOf, hexes, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const endDay = { type: "endDay" } as const;
const both = () => yard({ amber: "human", violet: "human" });

test("a hero walks, pays for the ground and sees more of the world", () => {
  const start = yard();
  assert.equal(activeFaction(start), "amber");
  const known = knownFields(mini, worldOf(start), "amber").size;
  const { state, events } = act(start, go(start, 3, 4));
  const [event] = events;
  assert.ok(event?.type === "heroMoved");
  assert.deepEqual([event.path.at(-1), event.moves, event.revealed], [fromOffset(3, 4), 3, true]);
  assert.deepEqual([heroOf(state).hex, heroOf(state).moves], [fromOffset(3, 4), 3]);
  assert.ok(knownFields(mini, worldOf(state), "amber").size > known);
  // What was seen once stays known, but only what is near is in sight
  const far = withHero(start, { hex: fromOffset(8, 3) });
  const left = hexKey(fromOffset(8, 5));
  const gone = worldOf(act(far, go(far, 8, 0)).state);
  assert.deepEqual(
    [inSight(mini, worldOf(far), "amber").has(left), inSight(mini, gone, "amber").has(left)],
    [true, false],
  );
  assert.ok(gone.explored.amber?.includes(left));
});

test("a long way takes several days", () => {
  const start = withHero(yard(), { moves: 2 });
  const first = act(start, go(start, 3, 4)).state;
  const way = heroPath(mini, worldOf(start), heroOf(start), fromOffset(3, 4))?.hexes ?? [];
  assert.deepEqual(daysOnWay(mini, worldOf(start), heroOf(start), way), [0, 0, 0, 1]);
  assert.equal(heroOf(first).moves, 0);
  assert.equal(refused(first, go(first, 3, 4)), "noMoves");
  const next = act(first, endDay).state;
  assert.deepEqual([worldOf(next).day, heroOf(next).moves], [2, 6]);
  assert.deepEqual(heroOf(act(next, go(next, 3, 4)).state).hex, fromOffset(3, 4));
});

test("walls, cliffs, unknown ground and other heroes stop a hero", () => {
  const start = yard();
  const move = (...path: readonly (readonly [number, number])[]) =>
    ({ type: "moveHero", hero: FOREMAN, path: hexes(...path) }) as const;
  assert.equal(refused(start, move([1, 2], [2, 2], [3, 2])), "noWay");
  assert.equal(refused(start, move([1, 2], [4, 2])), "noWay");
  assert.equal(refused(start, move([2, 2], [1, 2])), "noWay");
  assert.equal(refused(start, move([1, 2])), "noWay");
  assert.equal(refused(start, { ...move([1, 2], [2, 2]), hero: "s9" }), "noHero");
  const seen = withHero(start, { hex: fromOffset(5, 4) });
  // From height 0 to 2 there is no way, over the slope there is
  const path = heroPath(mini, worldOf(seen), heroOf(seen), fromOffset(6, 2));
  assert.deepEqual(path?.hexes.at(-2), fromOffset(5, 2));
  const far = withHero(start, { hex: fromOffset(2, 0) });
  assert.equal(
    refused(far, { type: "moveHero", hero: FOREMAN, path: hexes([2, 0], [3, 0], [4, 0], [5, 0], [6, 0]) }),
    "unexplored",
  );
  const friend = withHero(both(), { faction: "amber" }, "s4");
  const crowd = withHero(friend, { hex: fromOffset(9, 2) });
  assert.equal(refused(crowd, { type: "moveHero", hero: FOREMAN, path: hexes([9, 2], [10, 2]) }), "occupied");
});

test("a hero stops as soon as someone comes into sight", () => {
  const start = withHero(both(), { hex: fromOffset(9, 5) });
  const back = withHero(start, { hex: fromOffset(5, 4) });
  const pilot = worldOf(start).heroes.find(({ faction }) => faction === "violet");
  assert.ok(pilot);
  const { state, events } = act(back, go(back, 9, 4));
  assert.ok(distance(heroOf(state).hex, pilot.hex) === 3 && heroOf(state).moves > 0);
  assert.equal(revealsNothing(events), false);
});

test("factions take turns, and a new day begins after the last one", () => {
  const start = both();
  const second = act(start, endDay);
  assert.deepEqual([activeFaction(second.state), worldOf(second.state).day], ["violet", 1]);
  const third = act(second.state, endDay);
  assert.deepEqual([activeFaction(third.state), worldOf(third.state).day], ["amber", 2]);
  assert.deepEqual(third.events[0], { type: "dayStarted", faction: "amber", day: 2 });
});

test("a view holds what the faction knows, and rules work on it as on the game", () => {
  const start = both();
  const view = viewFor(mini, start, "amber");
  assert.deepEqual(
    worldOf(view).heroes.map(({ faction }) => faction),
    ["amber"],
  );
  assert.deepEqual(Object.keys(worldOf(view).explored), ["amber"]);
  assert.deepEqual(legalCommands(mini, view, "amber"), legalCommands(mini, start, "amber"));
  assert.deepEqual(legalCommands(mini, start, "violet"), []);
  const { events } = act(start, go(start, 2, 2));
  const heard = (faction: string) => eventsFor(mini, start, events, faction);
  assert.deepEqual([heard("violet"), heard("amber")], [[], events]);
});

test("every legal command is accepted, and only a walk over known ground can be taken back", () => {
  const start = yard();
  const legal = legalCommands(mini, start, "amber");
  assert.ok(legal.length > 10);
  for (const command of legal) act(start, command);
  const there = act(start, go(start, 2, 3)).state;
  const back = act(there, go(there, 1, 2));
  assert.equal(revealsNothing(back.events), true);
  assert.equal(revealsNothing(act(start, go(start, 3, 4)).events), false);
  assert.equal(revealsNothing(act(start, endDay).events), false);
});
