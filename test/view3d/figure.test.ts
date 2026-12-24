// Figures without a graphics card: three.js needs one only for drawing.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { hexOn } from "../../src/view/hexLayout.ts";
import { Figure, figureGeometry } from "../../src/view3d/figure.ts";
import { type KitClip, readKit } from "../../src/view3d/kit.ts";
import { groundOf, spaceAt } from "../../src/view3d/space.ts";
import arena from "../../stories/arena/story.ts";

const file = readFileSync(new URL("../../stories/arena/look/kit.bin", import.meta.url));
const kit = readKit(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const { models } = arena.look;

test("the kit has what a figure is made of", () => {
  assert.equal(kit.bones[0]?.parent, -1);
  for (const { index, places, joints, weights } of kit.parts.values()) {
    assert.ok(index.every((corner) => corner * 3 < places.length));
    assert.equal(joints?.length, (places.length / 3) * 4);
    assert.equal(weights?.length, joints?.length);
  }
});

test("every figure can be built and stands on the ground", () => {
  for (const [id, def] of Object.entries(models.figures)) {
    const geometry = figureGeometry(kit, def, "#ff0000");
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    assert.ok(box && Math.abs(box.min.y) < 0.35 && box.max.y > 1.5, `${id}: ${box?.min.y} to ${box?.max.y}`);
    geometry.dispose();
  }
});

test("a figure can take every pose of the kit", () => {
  const def = models.figures["unit.humans.swordsman"];
  assert.ok(def);
  const figure = new Figure(kit, figureGeometry(kit, def, "#ff0000"), def);
  for (const [name, clip] of kit.clips as ReadonlyMap<string, KitClip>) {
    for (const time of [0, 0.5, 1]) figure.pose(name, clip, time, 16);
  }
  figure.close();
});

test("a place in space belongs to the hex it was made from", () => {
  for (const hex of [
    { q: 0, r: 0 },
    { q: 5, r: 3 },
    { q: -4, r: 8 },
  ]) {
    assert.deepEqual(hexOn(groundOf(spaceAt(hex, 2))), hex);
  }
});
