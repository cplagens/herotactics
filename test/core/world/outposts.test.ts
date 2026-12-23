import assert from "node:assert/strict";
import { test } from "node:test";
import { revealsNothing } from "../../../src/core/apply.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import { regionsOf, territoryOf } from "../../../src/core/world/regions.ts";
import { inSight } from "../../../src/core/world/sight.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, go, heroOf, hexes, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const workshop = fromOffset(2, 5);

test("whoever enters an outpost holds it and the land around it", () => {
  const start = yard();
  const { state, events } = act(start, go(start, 2, 5));
  assert.deepEqual(events[1], { type: "outpostTaken", faction: "amber", outpost: "workshop", hex: workshop });
  assert.equal(worldOf(state).outposts[0]?.owner, "amber");
  const key = hexKey(fromOffset(4, 5));
  assert.deepEqual(
    [territoryOf(mini, worldOf(start)).get(key), territoryOf(mini, worldOf(state)).get(key)],
    [undefined, "amber"],
  );
  // It keeps watching after the hero has left
  const gone = act(state, { type: "endDay" }).state;
  const away = withHero(gone, { hex: fromOffset(0, 0) });
  assert.ok(inSight(mini, worldOf(away), "amber").has(key));
});

test("taking an outpost on the way is enough, and it can only be taken once", () => {
  const start = withHero(yard(), { hex: fromOffset(1, 5) });
  const { state, events } = act(start, { type: "moveHero", hero: "s1", path: hexes([1, 5], [2, 5], [3, 5]) });
  assert.deepEqual([heroOf(state).hex, events.length], [fromOffset(3, 5), 2]);
  const back = act(state, go(state, 2, 5));
  assert.equal(back.events.length, 1);
  assert.equal(revealsNothing(back.events), true);
});

test("every hex belongs to the nearest place within three hexes, and walls to nobody", () => {
  const regions = regionsOf(mini, worldOf(yard({ amber: "human", violet: "ai" })));
  assert.deepEqual(regions.get(hexKey(fromOffset(0, 1))), fromOffset(1, 2));
  assert.deepEqual(regions.get(hexKey(fromOffset(8, 4))), fromOffset(7, 4));
  assert.equal(regions.has(hexKey(fromOffset(3, 1))), false);
  assert.equal(regions.has(hexKey(fromOffset(6, 0))), false);
});

test("cities of others are closed, and unknown places are not in the view", () => {
  const both = yard({ amber: "human", violet: "human" });
  const near = withHero(both, { hex: fromOffset(9, 3) });
  const pilot = worldOf(near).heroes.find(({ faction }) => faction === "violet");
  const empty = withHero(near, { hex: fromOffset(11, 5) }, pilot?.id);
  assert.equal(refused(empty, { type: "moveHero", hero: "s1", path: hexes([9, 3], [10, 2]) }), "noWay");
  const view = worldOf(viewFor(mini, both, "amber"));
  assert.deepEqual([view.cities.length, view.outposts.map(({ outpost }) => outpost)], [1, ["workshop"]]);
});
