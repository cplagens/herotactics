// Colours of kit parts: a story replaces them, and shades go along. Three.js calculates with light, not with the numbers
// on the screen: `linear` turns those into light.
import type { Paint } from "../story/figure.ts";
import type { Colour } from "../story/types.ts";

export type Rgb = readonly [number, number, number];

/** How far a colour may be from a shade of `from`, and how much darker or lighter that shade may be. */
const NEAR = 30;
const SHADES = [0.3, 1.7] as const;

/** From "#rrggbb" to 0–255. */
export function rgbOf(colour: Colour): Rgb {
  const value = Number.parseInt(colour.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

export type Repaint = (colour: Rgb) => Rgb;

export function repainting(rules: readonly (readonly [Colour, Paint])[], faction: Colour): Repaint {
  const known = rules.map(([from, to]) => ({
    from: rgbOf(from),
    to: rgbOf(to === "faction" ? faction : to),
  }));
  return (colour) => {
    let best: Rgb = colour;
    let least = NEAR;
    for (const { from, to } of known) {
      const shade = dot(colour, from) / Math.max(1, dot(from, from));
      if (shade < SHADES[0] || shade > SHADES[1]) continue;
      const away = Math.hypot(...from.map((value, at) => value * shade - (colour[at] ?? 0)));
      if (away >= least) continue;
      least = away;
      best = [to[0] * shade, to[1] * shade, to[2] * shade];
    }
    return best;
  };
}

/** 0–255 as on the screen to 0–1 as light. */
export function linear(value: number): number {
  const part = Math.min(255, value) / 255;
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
}

export function mix(a: Rgb, b: Rgb, part: number): Rgb {
  const at = (index: 0 | 1 | 2) => a[index] + (b[index] - a[index]) * part;
  return [at(0), at(1), at(2)];
}

/** The same number between 0 and 1 for the same place: things differ from hex to hex, but not from battle to battle. */
export function chance(q: number, r: number, salt: number): number {
  const wave = Math.sin(q * 127.1 + r * 311.7 + salt * 74.7) * 43758.5453;
  return wave - Math.floor(wave);
}

const dot = (a: Rgb, b: Rgb) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
