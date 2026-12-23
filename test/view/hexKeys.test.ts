import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset, type Hex, hexKey, toOffset } from "../../src/core/hex.ts";
import type { Field, FieldMap } from "../../src/core/map.ts";
import { type Arrow, hexTowards } from "../../src/view/hexKeys.ts";
import { hexCentre, TURN_STEP } from "../../src/view/hexLayout.ts";

const COLUMNS = 6;
const ROWS = 6;
const fields: FieldMap = new Map(
  Array.from({ length: COLUMNS * ROWS }, (_, index): [string, Field] => {
    const hex = fromOffset(index % COLUMNS, Math.floor(index / COLUMNS));
    // Hills must not lead anyone astray
    return [hexKey(hex), { hex, terrain: "deck", height: index % 4 }];
  }),
) as FieldMap;

function walk(from: Hex, angle: number, ...arrows: Arrow[]): string {
  const column = hexCentre(from, 0, angle).x;
  let at = from;
  for (const arrow of arrows) at = hexTowards(fields, at, arrow, angle, column) ?? at;
  const { column: x, row } = toOffset(at);
  return `${x},${row}`;
}

test("left and right stay in the row, and stop at the edge", () => {
  assert.equal(walk(fromOffset(2, 3), 0, "ArrowRight", "ArrowRight"), "4,3");
  assert.equal(walk(fromOffset(1, 3), 0, "ArrowLeft", "ArrowLeft", "ArrowLeft"), "0,3");
});

test("up and down stay in the column, however far", () => {
  assert.equal(walk(fromOffset(2, 0), 0, "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown"), "2,4");
  assert.equal(walk(fromOffset(3, 5), 0, "ArrowUp", "ArrowUp"), "3,3");
  // Between two equally close ones to the right, and there the map ends
  assert.equal(walk(fromOffset(3, 1), 0, "ArrowUp", "ArrowUp"), "4,0");
});

test("every hex can be reached, and directions are those of the screen, however the map is turned", () => {
  for (let steps = -2; steps <= 4; steps++) {
    const angle = steps * TURN_STEP;
    const start = fromOffset(0, 0);
    const seen = new Set([hexKey(start)]);
    const open = [start];
    for (const from of open) {
      const here = hexCentre(from, 0, angle);
      for (const arrow of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] as const) {
        const to = hexTowards(fields, from, arrow, angle, here.x);
        if (!to) continue;
        const there = hexCentre(to, 0, angle);
        if (arrow === "ArrowLeft") assert.ok(there.x < here.x);
        if (arrow === "ArrowRight") assert.ok(there.x > here.x);
        if (arrow === "ArrowUp") assert.ok(there.y < here.y);
        if (arrow === "ArrowDown") assert.ok(there.y > here.y);
        if (!seen.has(hexKey(to))) open.push(to);
        seen.add(hexKey(to));
      }
    }
    assert.equal(seen.size, fields.size, `turned by ${steps}`);
  }
});
