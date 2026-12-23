// Short ways to write figures. What they return is plain data, as a pack needs it.
// Places are [forward, right, up], turns are [leans right, bows forward, turns right] in degrees.
import type { BoneDef, ClipDef, Key, Paint, PartDef, Vec } from "../../../../src/story/figure.ts";

export const INK = "#2b2a33";
export const SKIN = "#e0ac86";
export const WOOD = "#8f6238";
export const IRON = "#8d929c";
export const BRASS = "#d3a13e";
export const BONE = "#efe4c8";
export const LEATHER = "#5d4433";

export type Extra = { readonly front?: number; readonly bare?: boolean };

export const ball = (
  bone: string,
  paint: Paint,
  at: Vec,
  size: Vec | number,
  extra: Extra = {},
): PartDef => ({
  shape: "ball",
  bone,
  paint,
  at,
  size: typeof size === "number" ? [size, size, size] : size,
  ...extra,
});

type Long = (
  bone: string,
  paint: Paint,
  from: Vec,
  to: Vec,
  width: readonly [number, number] | number,
  extra?: Extra,
) => PartDef;
const long =
  (shape: "limb" | "tube"): Long =>
  (bone, paint, from, to, width, extra = {}) => ({
    shape,
    bone,
    paint,
    from,
    to,
    width: typeof width === "number" ? [width, width] : width,
    ...extra,
  });
export const limb = long("limb");
export const tube = long("tube");

export const box = (bone: string, paint: Paint, at: Vec, size: Vec, extra: Extra = {}): PartDef => ({
  shape: "box",
  bone,
  paint,
  at,
  size,
  ...extra,
});

export const plate = (bone: string, paint: Paint, points: readonly Vec[], extra: Extra = {}): PartDef => ({
  shape: "plate",
  bone,
  paint,
  points,
  ...extra,
});

/** The same on the left and on the right. `make` gets 1 for right and -1 for left. */
export const both = (make: (side: 1 | -1) => PartDef): PartDef[] => [make(-1), make(1)];

export const bone = (at: Vec, parent?: string, turn?: Vec): BoneDef => ({
  at,
  ...(parent === undefined ? {} : { parent }),
  ...(turn ? { turn } : {}),
});

type Change = Omit<Key, "time">;
/** Changes by time in percent, e.g. { 0: …, 50: …, 100: … }. */
export type Track = Readonly<Record<number, Change>>;

export const clip = (tracks: Readonly<Record<string, Track>>, duration?: number): ClipDef => ({
  ...(duration === undefined ? {} : { duration }),
  tracks: Object.fromEntries(
    Object.entries(tracks).map(([name, track]) => [
      name,
      Object.entries(track)
        .map(([time, change]) => ({ time: Number(time) / 100, ...change }))
        // Objects put whole numbers before all others
        .sort((a, b) => a.time - b.time),
    ]),
  ),
});

/** Never -0, which JSON would turn into 0. */
export const tenths = (value: number): number => Math.round(value * 10) / 10 + 0;

/** There and back again, once per round. `late`: percent by which it lags behind. */
export function sway(turn: Vec, late = 0): Track {
  const track: Record<number, Change> = {};
  for (let step = 0; step <= 8; step++) {
    const amount = Math.sin(((step * 12.5 - late) / 100) * 2 * Math.PI);
    const part = (value: number) => tenths(value * amount);
    track[step * 12.5] = { turn: [part(turn[0]), part(turn[1]), part(turn[2])] };
  }
  return track;
}
