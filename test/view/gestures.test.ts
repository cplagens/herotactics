import assert from "node:assert/strict";
import { test } from "node:test";
import { Gestures } from "../../src/view/gestures.ts";

function record() {
  const log: string[] = [];
  const gestures = new Gestures({
    onPan: (dx, dy) => log.push(`pan ${dx} ${dy}`),
    onZoom: (at, factor) => log.push(`zoom ${at.x},${at.y} ${factor}`),
    onTap: (at) => log.push(`tap ${at.x},${at.y}`),
  });
  return { log, gestures };
}
const at = (x: number, y: number) => ({ x, y });

test("a tap may tremble", () => {
  const { log, gestures } = record();
  gestures.down(1, at(100, 100));
  gestures.move(1, at(103, 102));
  gestures.up(1, at(103, 102));
  assert.deepEqual(log, ["tap 103,102"]);
  assert.equal(gestures.active, false);
});

test("a drag pans the full way and does not end in a tap, even back at the start", () => {
  const { log, gestures } = record();
  gestures.down(1, at(100, 100));
  gestures.move(1, at(104, 100));
  gestures.move(1, at(120, 100));
  gestures.move(1, at(100, 100));
  gestures.up(1, at(100, 100));
  assert.deepEqual(log, ["pan 20 0", "pan -20 0"]);
});

test("two fingers zoom around their middle, the remaining one pans on", () => {
  const { log, gestures } = record();
  gestures.down(1, at(100, 100));
  gestures.down(2, at(200, 100));
  gestures.move(2, at(300, 100));
  gestures.up(2, at(300, 100));
  gestures.move(1, at(101, 100));
  gestures.up(1, at(101, 100));
  assert.deepEqual(log, ["pan 50 0", "zoom 200,100 2", "pan 1 0"]);
});

test("a cancelled touch is no tap, moves without a button do nothing", () => {
  const { log, gestures } = record();
  gestures.move(1, at(5, 5));
  gestures.down(1, at(5, 5));
  gestures.up(1, at(5, 5), true);
  assert.deepEqual(log, []);
});
