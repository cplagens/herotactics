import assert from "node:assert/strict";
import { test } from "node:test";
import { clamp, fit, pan, toWorld, zoomAt } from "../../src/view/viewport.ts";

const bounds = { left: 0, top: 0, right: 1000, bottom: 500 };
const screen = { width: 800, height: 400 };

test("fit shows the whole map in the middle", () => {
  const view = fit(bounds, screen);
  assert.deepEqual([view.x, view.y], [500, 250]);
  const topLeft = toWorld(view, screen, { x: 0, y: 0 });
  const bottomRight = toWorld(view, screen, { x: 800, y: 400 });
  assert.ok(topLeft.x < 0 && topLeft.y < 0 && bottomRight.x > 1000 && bottomRight.y > 500);
  // A tiny window must not give a negative zoom
  assert.ok(fit(bounds, { width: 10, height: 10 }).zoom > 0);
});

test("pan moves the world point along with the finger", () => {
  const view = { x: 500, y: 250, zoom: 2 };
  const before = toWorld(view, screen, { x: 100, y: 100 });
  assert.deepEqual(toWorld(pan(view, 60, -20), screen, { x: 160, y: 80 }), before);
});

test("zoomAt keeps the point under the pointer, also at the limits", () => {
  const view = { x: 500, y: 250, zoom: 1 };
  const point = { x: 650, y: 90 };
  const before = toWorld(view, screen, point);
  for (const factor of [1.5, 0.9, 100, 0.001]) {
    const after = toWorld(zoomAt(view, screen, bounds, point, factor), screen, point);
    assert.ok(Math.abs(after.x - before.x) < 1e-9 && Math.abs(after.y - before.y) < 1e-9);
  }
  assert.equal(zoomAt(view, screen, bounds, point, 100).zoom, 3);
  assert.equal(zoomAt(view, screen, bounds, point, 0.001).zoom, fit(bounds, screen).zoom);
});

test("clamp keeps the middle of the screen on the map", () => {
  assert.deepEqual(clamp({ x: -50, y: 900, zoom: 1 }, bounds), { x: 0, y: 500, zoom: 1 });
  assert.deepEqual(clamp({ x: 10, y: 20, zoom: 1 }, bounds), { x: 10, y: 20, zoom: 1 });
});

test("fit leaves room for what lies over the edges", () => {
  const view = fit(bounds, screen, { top: 60, bottom: 20 });
  assert.ok(toWorld(view, screen, { x: 400, y: 60 }).y < 0);
  assert.ok(toWorld(view, screen, { x: 400, y: 380 }).y > 500);
  assert.ok(view.zoom < fit(bounds, screen).zoom);
});
