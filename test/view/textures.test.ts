import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset, hexKey, sameHex } from "../../src/core/hex.ts";
import type { Field, FieldMap } from "../../src/core/map.ts";
import type { GroundTexture } from "../../src/story/types.ts";
import { HEX_SIZE, hexOn, project, spotOf, TURN_STEP } from "../../src/view/hexLayout.ts";
import { chance, crestsOf, strokesOf } from "../../src/view/textures.ts";

const field = (column: number, row: number, terrain: string): Field => ({
  hex: fromOffset(column, row),
  terrain,
  height: 0,
});
const mapOf = (...fields: Field[]): FieldMap => new Map(fields.map((one) => [hexKey(one.hex), one]));
const ALL: GroundTexture[] = ["ripples", "waves", "cracks", "plates", "branches", "stones", "reeds", "barbs"];

test("every texture stays on its hex and looks the same each time", () => {
  const lone = field(1, 1, "sea");
  const middle = spotOf(lone.hex);
  for (const [texture, angle] of ALL.flatMap((one) => [0, TURN_STEP].map((angle) => [one, angle] as const))) {
    const strokes = strokesOf(texture, lone, mapOf(lone), angle);
    assert.ok(strokes.length > 0, texture);
    assert.deepEqual(strokesOf(texture, lone, mapOf(lone), angle), strokes);
    for (const { x, y } of strokes.flatMap(({ points }) => points)) {
      // A crooked line may bulge a little over the edge
      assert.ok(Math.hypot(x - middle.x, y - middle.y) < HEX_SIZE + 2, `${texture} at ${x},${y}`);
    }
  }
});

test("waves run on into the same water, but not up a shore", () => {
  const [here, beside] = [field(1, 1, "sea"), field(2, 1, "sea")];
  const leaves = (fields: FieldMap, angle = 0) =>
    crestsOf(here, fields, angle).some(({ points }) =>
      points.some((point) => !sameHex(hexOn(point), here.hex)),
    );
  assert.equal(leaves(mapOf(here, beside)), true);
  assert.equal(leaves(mapOf(here, { ...beside, height: 1 })), false);
  assert.equal(leaves(mapOf(here, { ...beside, terrain: "land" })), false);
});

test("waves roll across the screen, however the map is turned", () => {
  const sea = field(1, 1, "sea");
  for (const { points } of crestsOf(sea, mapOf(sea), TURN_STEP)) {
    const seen = points.map((point) => Math.round(project(point, TURN_STEP).y * 1000));
    assert.equal(new Set(seen).size, 1);
  }
});

test("chance is spread evenly", () => {
  const values = Array.from({ length: 1000 }, (_, index) => chance(index % 40, Math.floor(index / 40), 7));
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.ok(Math.abs(mean - 0.5) < 0.05 && Math.min(...values) < 0.02 && Math.max(...values) > 0.98);
});
