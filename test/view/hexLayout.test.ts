import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import type { Field, FieldMap } from "../../src/core/map.ts";
import { boundsOf, fieldAt, hexAt, hexCentre, hexCorners, LEVEL, SLAB } from "../../src/view/hexLayout.ts";

test("a hex contains its centre and everything just inside its corners", () => {
  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 6; column++) {
      const hex = fromOffset(column, row);
      assert.equal(hexKey(hexAt(hexCentre(hex))), hexKey(hex));
      for (const corner of hexCorners(hex, 0, 0.98)) assert.equal(hexKey(hexAt(corner)), hexKey(hex));
      for (const corner of hexCorners(hex, 0, 1.02)) assert.notEqual(hexKey(hexAt(corner)), hexKey(hex));
    }
  }
});

test("odd rows lie half a hex to the right", () => {
  const width = hexCentre(fromOffset(1, 0)).x - hexCentre(fromOffset(0, 0)).x;
  const shift = hexCentre(fromOffset(0, 1)).x - hexCentre(fromOffset(0, 0)).x;
  assert.ok(Math.abs(shift - width / 2) < 1e-9);
  assert.ok(Math.abs(hexCentre(fromOffset(0, 2)).x - hexCentre(fromOffset(0, 0)).x) < 1e-9);
});

const fieldOf = (column: number, row: number, height: number): Field => ({
  hex: fromOffset(column, row),
  terrain: "any",
  height,
});
const mapOf = (...fields: Field[]): FieldMap => new Map(fields.map((field) => [hexKey(field.hex), field]));

test("the bounds enclose all corners, the heights and the front edge", () => {
  const fields = [fieldOf(0, 0, 2), fieldOf(3, 1, 1)];
  const { left, top, right, bottom } = boundsOf(fields);
  const corners = fields.flatMap(({ hex, height }) => hexCorners(hex, height));
  const ground = fields.flatMap(({ hex }) => hexCorners(hex));
  assert.equal(left, Math.min(...corners.map(({ x }) => x)));
  assert.equal(right, Math.max(...corners.map(({ x }) => x)));
  assert.equal(top, Math.min(...corners.map(({ y }) => y)));
  assert.equal(bottom, Math.max(...ground.map(({ y }) => y)) + SLAB);
});

test("a raised field is found on its surface and on its sides", () => {
  const high = fieldOf(1, 1, 3);
  const fields = mapOf(high, fieldOf(1, 0, 0), fieldOf(1, 2, 0));
  for (const corner of hexCorners(high.hex, 3, 0.95)) assert.equal(fieldAt(fields, corner), high);
  const front = hexCorners(high.hex, 3)[3];
  assert.ok(front);
  assert.equal(fieldAt(fields, { x: front.x, y: front.y + 2 * LEVEL }), high);
});

test("a high field in front hides the one behind, a low one does not", () => {
  const behind = fieldOf(1, 0, 0);
  const right = hexCorners(behind.hex, 0, 0.8)[2];
  assert.ok(right);
  const front = (height: number) => fieldOf(1, 1, height);
  assert.equal(fieldAt(mapOf(behind, front(0)), right), behind);
  const wall = front(3);
  assert.equal(fieldAt(mapOf(behind, wall), right), wall);
});

test("beside the map there is no field", () => {
  assert.equal(fieldAt(mapOf(fieldOf(0, 0, 1)), { x: 500, y: 0 }), null);
});
