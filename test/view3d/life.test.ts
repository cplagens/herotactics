import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Vector3 } from "three";
import { closeness } from "../../src/view3d/Board.ts";
import { Figure, figureGeometry } from "../../src/view3d/figure.ts";
import { Flags, wavesAt } from "../../src/view3d/flag.ts";
import { readKit } from "../../src/view3d/kit.ts";
import { labelSize } from "../../src/view3d/labels.ts";
import { glanceAt } from "../../src/view3d/squads.ts";
import arena from "../../stories/arena/story.ts";

const file = readFileSync(new URL("../../stories/arena/look/kit.bin", import.meta.url));
const kit = readKit(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const figureOf = (unit: string) => {
  const def = arena.look.models.figures[`unit.${unit}`];
  assert.ok(def);
  return new Figure(kit, figureGeometry(kit, def, "#ff0000"), def);
};

test("the end of a sword is known, however it is swung, and a spitter holds nothing long", () => {
  const clip = kit.clips.get("1H_Melee_Attack_Slice_Diagonal");
  assert.ok(clip);
  const figure = figureOf("humans.swordsman");
  const [start, blow] = [figure.edgeAt(clip, 0.1), figure.edgeAt(clip, 0.42)];
  assert.ok(start && blow);
  assert.ok(start.tip.distanceTo(blow.tip) > 0.5, "it moves");
  assert.ok(blow.tip.distanceTo(new Vector3()) < 4, "it stays with the figure");
  assert.equal(figureOf("demons.spitter").edgeAt(clip, 0.4), null);
});

test("glances begin and end straight ahead and never jump", () => {
  let last = glanceAt(0, 3);
  let seen = 0;
  for (let clock = 0; clock < 120_000; clock += 16) {
    const now = glanceAt(clock, 3);
    assert.ok(Math.abs(now - last) < 0.05, `at ${clock}: ${last} to ${now}`);
    seen = Math.max(seen, Math.abs(now));
    last = now;
  }
  assert.ok(seen > 0.4);
});

test("the view is nearest when the blow lands and back at the end", () => {
  assert.deepEqual([closeness(0), closeness(0.35), closeness(1)], [0, 1, 0]);
});

test("a white flag goes up beside the figure, waves at its free end, and is gone when nobody needs it", () => {
  const flags = new Flags();
  const place = new Vector3(2, 1, 3);
  flags.show("d1", place, 0, 0);
  assert.equal(flags.group.children.length, 0, "whoever still fights has none");
  flags.show("d1", place, 0.5, 0);
  const [flag] = flags.group.children;
  assert.ok(flag?.visible);
  assert.equal(flag.scale.y, 0.5);
  assert.ok(flag.position.distanceTo(place) < 1);
  assert.equal(wavesAt(0, 1234), 0);
  assert.notEqual(wavesAt(1, 0), wavesAt(1, 400));
  flags.hide("d1");
  assert.equal(flag.visible, false);
});

test("numbers keep their size on a phone and grow with the figures on a large screen", () => {
  assert.equal(labelSize(20), 1);
  assert.equal(labelSize(27), 1);
  assert.ok(labelSize(55) > 1.7);
  assert.ok(labelSize(110) > 3);
  assert.equal(labelSize(2000), 5);
});
