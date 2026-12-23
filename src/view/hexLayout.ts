// Hex ↔ pixel, the only place that knows it. World units: one unit is one CSS pixel at zoom 1.
// The ground is seen at a slant: depth shrinks, and height moves a hex up the screen. The map can be turned under the
// player's eye: `angle` in radians, clockwise on the screen, 0 = north at the back.
import { DIRECTIONS, type Hex, hexKey, roundHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";

export type Point = { readonly x: number; readonly y: number };
/** A place on the ground, whichever way the map is turned. */
export type Spot = Point & { readonly height: number };
export type Box = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

/** Centre to corner. At zoom 1 a hex is 55 wide, more than the 44 px a finger needs (ARCHITECTURE §11). */
export const HEX_SIZE = 32;
const HALF_WIDTH = (HEX_SIZE * Math.sqrt(3)) / 2;
/** How much of its depth the ground keeps. Flatter looks better, but leaves less room for fingers and squads. */
export const TILT = 0.7;
/** How far one level of height lifts a hex. */
export const LEVEL = 11;
/** Thickness of the ground at height 0, visible at the front edge of the map. */
export const SLAB = 7;

/** One step of turning: the hexes then lie on the screen as before. */
export const TURN_STEP = Math.PI / 3;

export function spotOf(hex: Hex, height = 0): Spot {
  return { x: HALF_WIDTH * (2 * hex.q + hex.r), y: HEX_SIZE * 1.5 * hex.r, height };
}

export function project({ x, y, height }: Spot, angle: number): Point {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return { x: x * cos - y * sin, y: (x * sin + y * cos) * TILT - height * LEVEL };
}

/** The place on the ground at height 0 that is seen at a point of the world. */
export function groundAt(point: Point, angle: number): Spot {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const depth = point.y / TILT;
  return { x: point.x * cos + depth * sin, y: depth * cos - point.x * sin, height: 0 };
}

/** The middle of the surface of a hex. */
export function hexCentre(hex: Hex, height = 0, angle = 0): Point {
  return project(spotOf(hex, height), angle);
}

/** The hex at a point of the world, as if everything had height 0. May lie outside the map. */
export function hexAt(point: Point, angle = 0): Hex {
  return hexOn(groundAt(point, angle));
}

/** The hex around a place on the ground. */
export function hexOn({ x, y }: Point): Hex {
  const r = y / (HEX_SIZE * 1.5);
  return roundHex(x / (2 * HALF_WIDTH) - r / 2, r, 1);
}

/** The field seen at a point, on its surface or its sides. Null: beside the map. */
export function fieldAt(fields: FieldMap, { x, y }: Point, angle = 0): Field | null {
  let highest = 0;
  for (const { height } of fields.values()) highest = Math.max(highest, height);
  // Down along the line of sight: what is higher at the front hides what lies behind it
  for (let lift = highest * LEVEL; lift >= 0; lift--) {
    const field = fields.get(hexKey(hexAt({ x, y: y + lift }, angle)));
    if (field && field.height * LEVEL >= lift) return field;
  }
  return null;
}

/** The six corners of the surface, clockwise. `scale` below 1 gives a smaller hex with the same centre. */
export function hexCorners(hex: Hex, height = 0, scale = 1, angle = 0): Point[] {
  const { x, y } = spotOf(hex);
  const [w, h] = [HALF_WIDTH * scale, HEX_SIZE * scale];
  const corners = [
    { x, y: y - h },
    { x: x + w, y: y - h / 2 },
    { x: x + w, y: y + h / 2 },
    { x, y: y + h },
    { x: x - w, y: y + h / 2 },
    { x: x - w, y: y - h / 2 },
  ];
  return corners.map((corner) => project({ ...corner, height }, angle));
}

/** The edges around a group of hexes: `edge` runs from that corner of `hexCorners` to the next one. */
export function rimOf(hexes: readonly Hex[]): { readonly hex: Hex; readonly edge: number }[] {
  const inside = new Set(hexes.map(hexKey));
  return hexes.flatMap((hex) =>
    DIRECTIONS.flatMap(({ q, r }, direction) =>
      // Corners run clockwise from the top, directions counter-clockwise from the east
      inside.has(hexKey({ q: hex.q + q, r: hex.r + r })) ? [] : [{ hex, edge: (7 - direction) % 6 }],
    ),
  );
}

export type Side = {
  readonly from: Point;
  readonly to: Point;
  /** From -1, facing left, to 1, facing right. */
  readonly facing: number;
};

/** The edges of a hex whose sides face the player. */
export function frontSides(corners: readonly Point[]): Side[] {
  return corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length] as Point;
    // Clockwise, so the front runs from right to left. Edges seen exactly from the side have nothing to show.
    return to.x < from.x - 0.01 ? [{ from, to, facing: (to.y - from.y) / TILT / HEX_SIZE }] : [];
  });
}

/** The box around all fields, with height and the front edge of the ground. */
export function boundsOf(fields: Iterable<Field>, angle = 0): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { hex, height } of fields) {
    for (const { x, y } of hexCorners(hex, 0, 1, angle)) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y - height * LEVEL);
      bottom = Math.max(bottom, y + SLAB);
    }
  }
  return { left, top, right, bottom };
}
