import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { Eye } from "../../src/view3d/eye.ts";

/** A field 30 wide and 14 deep. */
const FIELD = [new Vector3(0, 0, 0), new Vector3(30, 0, 0), new Vector3(30, 0, 14), new Vector3(0, 0, 14)];
const insets = { top: 50, bottom: 24 };
function eyeAt(width: number, height: number): Eye {
  const eye = new Eye(insets);
  eye.resize({ width, height });
  eye.fit(FIELD);
  return eye;
}
const inSight = (eye: Eye, width: number, height: number) =>
  FIELD.every((corner) => {
    const { x, y } = eye.screenOf(corner);
    return x >= 0 && x <= width && y >= insets.top - 1 && y <= height - insets.bottom + 1;
  });

test("the whole field is in sight, also while the mouse turns it", () => {
  const eye = eyeAt(844, 390);
  assert.equal(eye.angle, 0);
  for (let step = 0; step < 12; step++) {
    assert.ok(inSight(eye, 844, 390), `step ${step}`);
    eye.spin(0.55, null);
  }
});

test("held upright the narrow side is in front, the own squads on the left come first", () => {
  const eye = eyeAt(390, 844);
  assert.ok(inSight(eye, 390, 844));
  const [left, right] = [eye.screenOf(new Vector3(0, 0, 7)), eye.screenOf(new Vector3(30, 0, 7))];
  assert.ok(left.y > right.y + 200);
  // Above the card with the texts
  assert.ok(left.y < 844 * 0.78);
});

test("the place between two fingers stays there while they turn", () => {
  const eye = eyeAt(844, 390);
  const at = { x: 500, y: 220 };
  const before = eye.groundAt(at, 0);
  eye.spin(0.4, at);
  const after = eye.groundAt(at, 0);
  assert.ok(before && after && before.distanceTo(after) < 0.01);
});

test("clockwise: what lies in front moves to the left", () => {
  const eye = eyeAt(844, 390);
  const front = new Vector3(15, 0, 14);
  const { x } = eye.screenOf(front);
  eye.spin(0.3, null);
  assert.ok(eye.screenOf(front).x < x - 20);
});

test("a turned field stays turned when the window changes", () => {
  const eye = eyeAt(844, 390);
  eye.spin(0.3, null);
  eye.resize({ width: 390, height: 844 });
  eye.fit(FIELD);
  assert.ok(Math.abs(eye.angle - 0.3) < 1e-9);
});

test("with the whole field in sight the view hardly moves for somebody at the edge", () => {
  const eye = new Eye({ top: 0, bottom: 0 });
  eye.resize({ width: 1500, height: 900 });
  const corners = [
    ...[new Vector3(-12, 0, -6), new Vector3(12, 0, -6)],
    ...[new Vector3(-12, 0, 6), new Vector3(12, 0, 6)],
  ];
  eye.fit(corners);
  const edge = new Vector3(11.5, 0, 0);
  const before = eye.screenOf(edge).x;
  eye.lookAt(edge, 0.42);
  for (let step = 0; step < 100; step++) eye.update(16, false);
  const moved = before - eye.screenOf(edge).x;
  assert.ok(moved > 0 && moved < 150, `${moved} pixels`);
});
