import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import { boundsOf, hexAt, hexCentre, hexCorners } from "../../src/view/hexLayout.ts";

test("a hex contains its centre and everything just inside its corners", () => {
  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 6; column++) {
      const hex = fromOffset(column, row);
      assert.equal(hexKey(hexAt(hexCentre(hex))), hexKey(hex));
      for (const corner of hexCorners(hex, 0.98)) assert.equal(hexKey(hexAt(corner)), hexKey(hex));
      for (const corner of hexCorners(hex, 1.02)) assert.notEqual(hexKey(hexAt(corner)), hexKey(hex));
    }
  }
});

test("odd rows lie half a hex to the right", () => {
  const width = hexCentre(fromOffset(1, 0)).x - hexCentre(fromOffset(0, 0)).x;
  const shift = hexCentre(fromOffset(0, 1)).x - hexCentre(fromOffset(0, 0)).x;
  assert.ok(Math.abs(shift - width / 2) < 1e-9);
  assert.ok(Math.abs(hexCentre(fromOffset(0, 2)).x - hexCentre(fromOffset(0, 0)).x) < 1e-9);
});

test("the bounds enclose all corners", () => {
  const hexes = [fromOffset(0, 0), fromOffset(3, 1)];
  const { left, top, right, bottom } = boundsOf(hexes);
  const corners = hexes.flatMap((hex) => hexCorners(hex));
  assert.equal(left, Math.min(...corners.map(({ x }) => x)));
  assert.equal(right, Math.max(...corners.map(({ x }) => x)));
  assert.equal(top, Math.min(...corners.map(({ y }) => y)));
  assert.equal(bottom, Math.max(...corners.map(({ y }) => y)));
});
