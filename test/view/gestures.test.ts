import assert from "node:assert/strict";
import { test } from "node:test";
import { Gestures } from "../../src/view/gestures.ts";

/** `loose`: whether what lies under the finger can be carried. */
function record(loose = false) {
  const log: string[] = [];
  const gestures = new Gestures({
    onPan: (dx, dy) => log.push(`pan ${dx} ${dy}`),
    onZoom: (at, factor) => log.push(`zoom ${at.x},${at.y} ${factor}`),
    onTwist: (_at, by) => log.push(`twist ${by.toFixed(2)}`),
    onTap: (at) => log.push(`tap ${at.x},${at.y}`),
    onGrab: (at) => {
      if (loose) log.push(`grab ${at.x},${at.y}`);
      return loose;
    },
    onCarry: (at) => log.push(`carry ${at.x},${at.y}`),
    onDrop: (at) => log.push(at ? `drop ${at.x},${at.y}` : "let go"),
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

test("a figure is carried from where the finger came down, and the map stays", () => {
  const { log, gestures } = record(true);
  gestures.down(1, at(100, 100));
  gestures.move(1, at(104, 100));
  gestures.move(1, at(120, 100));
  gestures.move(1, at(140, 110));
  gestures.up(1, at(140, 110));
  assert.deepEqual(log, ["grab 100,100", "carry 120,100", "carry 140,110", "drop 140,110"]);
});

test("a tap on a figure stays a tap", () => {
  const { log, gestures } = record(true);
  gestures.down(1, at(100, 100));
  gestures.up(1, at(102, 100));
  assert.deepEqual(log, ["tap 102,100"]);
});

test("a second finger or a cancelled touch lets go of the figure without a goal", () => {
  const { log, gestures } = record(true);
  gestures.down(1, at(100, 100));
  gestures.move(1, at(120, 100));
  gestures.down(2, at(200, 100));
  gestures.up(2, at(200, 100));
  gestures.up(1, at(120, 100));
  gestures.down(1, at(0, 0));
  gestures.move(1, at(20, 0));
  gestures.up(1, at(20, 0), true);
  assert.deepEqual(log, ["grab 100,100", "carry 120,100", "let go", "grab 0,0", "carry 20,0", "let go"]);
});

test("two fingers going round each other turn, but not while they only tremble", () => {
  const { log, gestures } = record();
  const round = (angle: number) => at(100 + 100 * Math.cos(angle), 100 + 100 * Math.sin(angle));
  gestures.down(1, at(100, 100));
  gestures.down(2, round(3));
  const twists = () => log.filter((line) => line.startsWith("twist"));
  gestures.move(2, round(3.1));
  assert.deepEqual(twists(), []);
  gestures.move(2, round(3.2));
  // Over the place where angles begin anew
  gestures.move(2, round(3.3));
  gestures.move(2, round(3.1));
  assert.deepEqual(twists(), ["twist 0.10", "twist -0.20"]);
});
