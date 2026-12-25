// Where particles are follows from their age alone, so no graphics card is needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PuffDef } from "../../src/story/effect.ts";
import { defsOf } from "../../src/view3d/effects.ts";
import { driftAt, lengthOf, puffAt } from "../../src/view3d/particles.ts";

const puff: PuffDef = { many: 10, colours: ["#ffffff", "#000000"], size: [1, 2], lasts: 400 };

test("a cloud comes, goes and looks the same each time it is asked for", () => {
  assert.equal(puffAt(puff, 0).length, 10);
  assert.equal(puffAt(puff, -1).length, 0);
  assert.equal(puffAt(puff, lengthOf(puff)).length, 0);
  assert.deepEqual(puffAt(puff, 130), puffAt(puff, 130));
  assert.equal(puffAt(puff, 130, {}, 0.4).length, 4);
});

test("with a duration they come one after the other, and all are gone at the end", () => {
  const slow = { ...puff, during: 300, wait: 100 };
  assert.equal(puffAt(slow, 90).length, 0);
  assert.equal(puffAt(slow, 260).length, 5);
  assert.equal(puffAt(slow, lengthOf(slow)).length, 0);
});

test("along a way the first ones stay behind and the last ones are at the goal", () => {
  const places = puffAt({ ...puff, from: [0, 1] }, 380, { way: { from: [-10, 0, 0], time: 380 } }).map(
    ({ place }) => place[0],
  );
  assert.ok((places[0] ?? 0) < -9 && (places.at(-1) ?? -10) > -1);
});

test("nothing sinks into the ground, and what drifts never ends", () => {
  const heavy = { ...puff, from: [1, 1], up: 1, falls: 9 } as const;
  for (let age = 0; age < 400; age += 40) assert.ok(puffAt(heavy, age).every(({ place }) => place[1] > 0));
  for (const clock of [0, 1234, 987654]) assert.equal(driftAt(puff, clock).length, 10);
});

test("a unit has its own effects, and the usual ones for the rest", () => {
  const own = [puff];
  const look = { cues: { strike: [], heal: [puff, puff] }, units: { mage: { strike: own } } };
  assert.equal(defsOf(look, "strike", "mage"), own);
  assert.equal(defsOf(look, "heal", "mage"), look.cues.heal);
  assert.equal(defsOf(look, "burst", null), null);
});
