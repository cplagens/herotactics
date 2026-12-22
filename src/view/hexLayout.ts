// Hex ↔ pixel, the only place that knows it. World units: one unit is one CSS pixel at zoom 1.
import { type Hex, roundHex } from "../core/hex.ts";

export type Point = { readonly x: number; readonly y: number };
export type Box = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

/** Centre to corner. At zoom 1 a hex is 55 wide, more than the 44 px a finger needs (ARCHITECTURE §11). */
export const HEX_SIZE = 32;
const HALF_WIDTH = (HEX_SIZE * Math.sqrt(3)) / 2;

export function hexCentre(hex: Hex): Point {
  return { x: HALF_WIDTH * (2 * hex.q + hex.r), y: HEX_SIZE * 1.5 * hex.r };
}

/** The hex at a point of the world. May lie outside the map. */
export function hexAt(point: Point): Hex {
  const r = point.y / (HEX_SIZE * 1.5);
  return roundHex(point.x / (2 * HALF_WIDTH) - r / 2, r, 1);
}

/** The six corners, clockwise from the top. `scale` below 1 gives a smaller hex with the same centre. */
export function hexCorners(hex: Hex, scale = 1): Point[] {
  const { x, y } = hexCentre(hex);
  const [w, h] = [HALF_WIDTH * scale, HEX_SIZE * scale];
  return [
    { x, y: y - h },
    { x: x + w, y: y - h / 2 },
    { x: x + w, y: y + h / 2 },
    { x, y: y + h },
    { x: x - w, y: y + h / 2 },
    { x: x - w, y: y - h / 2 },
  ];
}

/** The box around all hexes, corners included. */
export function boundsOf(hexes: Iterable<Hex>): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const hex of hexes) {
    const { x, y } = hexCentre(hex);
    left = Math.min(left, x - HALF_WIDTH);
    right = Math.max(right, x + HALF_WIDTH);
    top = Math.min(top, y - HEX_SIZE);
    bottom = Math.max(bottom, y + HEX_SIZE);
  }
  return { left, top, right, bottom };
}
