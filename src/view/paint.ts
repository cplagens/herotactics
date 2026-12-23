// Small helpers between our plain values and Phaser's.
import Phaser from "phaser";
import type { Colour } from "../story/types.ts";
import type { Point } from "./hexLayout.ts";

export function toNumber(colour: Colour): number {
  return Number.parseInt(colour.slice(1), 16);
}

/** `part` below 1 is darker. */
export function darker(colour: number, part: number): number {
  const channel = (shift: number) => Math.round(((colour >> shift) & 0xff) * part) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** `part` of the way to white. */
export function lighter(colour: number, part: number): number {
  const channel = (shift: number) => {
    const value = (colour >> shift) & 0xff;
    return Math.round(value + (255 - value) * part) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

// Phaser's types ask for its own vectors
export function vectors(points: readonly Point[]): Phaser.Math.Vector2[] {
  return points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
}
