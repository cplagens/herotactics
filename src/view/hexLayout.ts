// Hex ↔ pixel, the only place that knows it. World units: one unit is one CSS pixel at zoom 1.
// The ground is seen at an angle from the south: rows move closer together, and height moves a hex up the screen.
import { type Hex, hexKey, roundHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";

export type Point = { readonly x: number; readonly y: number };
export type Box = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

/** Centre to corner, along a row. At zoom 1 a hex is 55 wide, more than the 44 px a finger needs (ARCHITECTURE §11). */
export const HEX_SIZE = 32;
const HALF_WIDTH = (HEX_SIZE * Math.sqrt(3)) / 2;
/** How much of its depth the ground keeps. Flatter looks better, but leaves less room for fingers and squads. */
const TILT = 0.7;
const HALF_DEPTH = HEX_SIZE * TILT;
/** How far one level of height lifts a hex. */
export const LEVEL = 11;
/** Thickness of the ground at height 0, visible at the front edge of the map. */
export const SLAB = 7;

/** The middle of the surface of a hex. */
export function hexCentre(hex: Hex, height = 0): Point {
  return { x: HALF_WIDTH * (2 * hex.q + hex.r), y: HALF_DEPTH * 1.5 * hex.r - height * LEVEL };
}

/** The hex at a point of the world, as if everything had height 0. May lie outside the map. */
export function hexAt(point: Point): Hex {
  const r = point.y / (HALF_DEPTH * 1.5);
  return roundHex(point.x / (2 * HALF_WIDTH) - r / 2, r, 1);
}

/** The field seen at a point, on its surface or its sides. Null: beside the map. */
export function fieldAt(fields: FieldMap, { x, y }: Point): Field | null {
  let highest = 0;
  for (const { height } of fields.values()) highest = Math.max(highest, height);
  // Down along the line of sight: what is higher at the front hides what lies behind it
  for (let lift = highest * LEVEL; lift >= 0; lift--) {
    const field = fields.get(hexKey(hexAt({ x, y: y + lift })));
    if (field && field.height * LEVEL >= lift) return field;
  }
  return null;
}

/** The six corners of the surface, clockwise from the back. `scale` below 1 gives a smaller hex, same centre. */
export function hexCorners(hex: Hex, height = 0, scale = 1): Point[] {
  const { x, y } = hexCentre(hex, height);
  const [w, h] = [HALF_WIDTH * scale, HALF_DEPTH * scale];
  return [
    { x, y: y - h },
    { x: x + w, y: y - h / 2 },
    { x: x + w, y: y + h / 2 },
    { x, y: y + h },
    { x: x - w, y: y + h / 2 },
    { x: x - w, y: y - h / 2 },
  ];
}

/** The box around all fields, with height and the front edge of the ground. */
export function boundsOf(fields: Iterable<Field>): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { hex, height } of fields) {
    const { x, y } = hexCentre(hex);
    left = Math.min(left, x - HALF_WIDTH);
    right = Math.max(right, x + HALF_WIDTH);
    top = Math.min(top, y - HALF_DEPTH - height * LEVEL);
    bottom = Math.max(bottom, y + HALF_DEPTH + SLAB);
  }
  return { left, top, right, bottom };
}
