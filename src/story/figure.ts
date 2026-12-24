// Figures: units built from simple solids on joints, so that they can be seen from every side and move.
// Places are [forward, right, up] in units of the board: a hex is 55 wide, a figure about 40 high. 0 = the ground.
import type { Colour } from "./types.ts";

export type Vec = readonly [number, number, number];
/** "faction" is the signal colour of whoever leads the squad. */
export type Paint = Colour | "faction";

export type BoneDef = {
  readonly parent?: string;
  /** The joint, seen from the joint of the parent. */
  readonly at: Vec;
  /** At rest, in degrees, as in `Key`. */
  readonly turn?: Vec;
};

type PartBase = {
  /** Places of the part are seen from the joint of this bone. Without: from the ground. */
  readonly bone?: string;
  readonly paint: Paint;
  /** Draws the part as if it were this much closer to the eye, where the order comes out wrong. */
  readonly front?: number;
  /** Without an outline, for small things such as eyes. */
  readonly bare?: boolean;
};

export type PartDef = PartBase &
  (
    | { readonly shape: "ball"; readonly at: Vec; readonly size: Vec }
    /** Round at both ends. `width` is the radius at each end. */
    | {
        readonly shape: "limb";
        readonly from: Vec;
        readonly to: Vec;
        readonly width: readonly [number, number];
      }
    /** Flat at both ends: barrels, coats, hats. */
    | {
        readonly shape: "tube";
        readonly from: Vec;
        readonly to: Vec;
        readonly width: readonly [number, number];
      }
    /** `size` is half of each edge. */
    | { readonly shape: "box"; readonly at: Vec; readonly size: Vec }
    /** Flat and thin, seen from both sides: blades, fins, cloth. */
    | { readonly shape: "plate"; readonly points: readonly Vec[] }
  );

/**
 * What a figure can be doing. "strike", "shoot" and "cast" land at 0.35 of their time; "move" takes one round per hex.
 * "win" and "lose" are for whoever still stands at the end. A missing clip: "shoot", "cast" and "kick" look like "strike",
 * anything else like standing still.
 */
export type ClipName =
  "idle" | "move" | "strike" | "shoot" | "cast" | "kick" | "hurt" | "fall" | "win" | "lose";

export type Key = {
  /** From 0 to 1. */
  readonly time: number;
  /** Degrees on top of the rest: [leans right, bows forward, turns right]. */
  readonly turn?: Vec;
  readonly shift?: Vec;
  readonly scale?: Vec;
};
export type ClipDef = {
  /** Milliseconds for one round of the clips that repeat: idle, win and lose. The others follow what happens. */
  readonly duration?: number;
  /** By bone. Between two keys the movement starts and ends softly. */
  readonly tracks: Readonly<Record<string, readonly Key[]>>;
};

export type FigureDef = {
  readonly bones: Readonly<Record<string, BoneDef>>;
  readonly parts: readonly PartDef[];
  /** Bones that get bigger with the damage the unit does. */
  readonly weapon?: readonly string[];
  readonly clips: Readonly<Partial<Record<ClipName, ClipDef>>>;
};
