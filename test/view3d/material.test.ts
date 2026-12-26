import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { figureGeometry } from "../../src/view3d/figure.ts";
import { readKit } from "../../src/view3d/kit.ts";
import { metalTest } from "../../src/view3d/material.ts";
import { noiseOf } from "../../src/view3d/surfaces.ts";
import arena from "../../stories/arena/story.ts";

const file = readFileSync(new URL("../../stories/arena/look/kit.bin", import.meta.url));
const kit = readKit(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const { models } = arena.look;

test("shades of a metal are metal, a grey beard, skin and black hair are not", () => {
  const isMetal = metalTest(["#98a4aa"]);
  assert.ok(isMetal([0x98, 0xa4, 0xaa]) && isMetal([0x4c, 0x52, 0x55]));
  assert.ok(!isMetal([0x92, 0x8a, 0x82]) && !isMetal([0xeb, 0xbc, 0x93]) && !isMetal([0x22, 0x22, 0x24]));
});

test("a knight is mostly metal, a priest hardly", () => {
  const share = (unit: string) => {
    const def = models.figures[`unit.${unit}`];
    assert.ok(def);
    const list = figureGeometry(kit, def, "#5c9bf0", models.metals).getAttribute("metal");
    let sum = 0;
    for (let index = 0; index < list.count; index++) sum += list.getX(index);
    return sum / list.count;
  };
  assert.ok(share("humans.guard") > 0.6);
  assert.ok(share("humans.priest") < 0.35);
});

test("the grain of the ground fits to itself at the edges", () => {
  const size = 64;
  const noise = noiseOf(size);
  assert.ok(noise.every((value) => value >= 0 && value <= 1));
  for (let row = 0; row < size; row++) {
    const [first = 0, last = 0] = [noise[row * size], noise[row * size + size - 1]];
    assert.ok(Math.abs(first - last) < 0.3, `row ${row}: ${last} to ${first}`);
  }
});
