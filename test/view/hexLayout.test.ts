import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset, hexKey, neighbours } from "../../src/core/hex.ts";
import type { Field, FieldMap } from "../../src/core/map.ts";
import {
  boundsOf,
  fieldAt,
  frontSides,
  groundAt,
  hexAt,
  hexCentre,
  hexCorners,
  LEVEL,
  project,
  rimOf,
  SLAB,
  TURN_STEP,
} from "../../src/view/hexLayout.ts";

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

test("a hex is found again however the map is turned", () => {
  for (const angle of [0.4, TURN_STEP, 2 * TURN_STEP, -TURN_STEP, 7]) {
    const hex = fromOffset(4, 3);
    assert.equal(hexKey(hexAt(hexCentre(hex, 0, angle), angle)), hexKey(hex));
    for (const corner of hexCorners(hex, 0, 0.98, angle)) {
      assert.equal(hexKey(hexAt(corner, angle)), hexKey(hex));
    }
    const point = { x: 70, y: -40 };
    const back = project(groundAt(point, angle), angle);
    assert.ok(Math.abs(back.x - point.x) < 1e-9 && Math.abs(back.y - point.y) < 1e-9);
  }
});

test("turned by half, what a high field hid lies in front of it", () => {
  const behind = fieldOf(1, 0, 0);
  const wall = fieldOf(1, 1, 3);
  const fields = mapOf(behind, wall);
  const seen = (angle: number) =>
    hexCorners(behind.hex, 0, 0.9, angle).filter((corner) => fieldAt(fields, corner, angle) === behind)
      .length;
  assert.ok(seen(0) < 6);
  assert.equal(seen(3 * TURN_STEP), 6);
});

test("two sides face the player after every step, three in between", () => {
  const sides = (angle: number) => frontSides(hexCorners(fromOffset(2, 2), 0, 1, angle));
  for (let step = 0; step < 6; step++) {
    const facing = sides(step * TURN_STEP)
      .map((side) => side.facing)
      .sort((a, b) => b - a);
    assert.deepEqual(
      facing.map((value) => value.toFixed(2)),
      ["0.50", "-0.50"],
    );
  }
  assert.equal(sides(0.3).length, 3);
});

test("the rim of a group leaves out exactly the edges between its hexes", () => {
  const one = fromOffset(2, 2);
  assert.equal(rimOf([one]).length, 6);
  for (const other of neighbours(one)) {
    const rim = rimOf([one, other]);
    assert.equal(rim.length, 10);
    const missing = [0, 1, 2, 3, 4, 5].find(
      (edge) => !rim.some((side) => side.hex === one && side.edge === edge),
    );
    assert.ok(missing !== undefined);
    const [from, to] = [hexCorners(one)[missing], hexCorners(one)[(missing + 1) % 6]];
    const [here, there] = [hexCentre(one), hexCentre(other)];
    assert.ok(from && to);
    // The shared edge lies halfway between the two
    assert.ok(Math.hypot(from.x + to.x - here.x - there.x, from.y + to.y - here.y - there.y) < 0.01);
  }
});
