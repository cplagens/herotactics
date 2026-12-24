// Between places of the battlefield, as beats.ts and hexLayout.ts know them, and the space of three.js: x to the right,
// y up, z to the front. One unit is about half a figure.
import { Vector3 } from "three";
import type { Hex } from "../core/hex.ts";
import { HEX_SIZE, type Point, type Spot, spotOf } from "../view/hexLayout.ts";

/** Centre to corner. */
export const RADIUS = 1.32;
/** One level of height. */
export const STEP = 0.75;
export const SCALE = RADIUS / HEX_SIZE;

export function spaceOf({ x, y, height }: Spot): Vector3 {
  return new Vector3(x * SCALE, height * STEP, y * SCALE);
}
export const spaceAt = (hex: Hex, height: number): Vector3 => spaceOf(spotOf(hex, height));

export const groundOf = ({ x, z }: { readonly x: number; readonly z: number }): Point => ({
  x: x / SCALE,
  y: z / SCALE,
});

/** The corners of a hex around its middle, clockwise from the back. `scale` below 1: smaller. */
export function rim(scale = 1): readonly (readonly [number, number])[] {
  const [w, h] = [(RADIUS * Math.sqrt(3) * scale) / 2, RADIUS * scale];
  return [
    [0, -h],
    [w, -h / 2],
    [w, h / 2],
    [0, h],
    [-w, h / 2],
    [-w, -h / 2],
  ];
}
