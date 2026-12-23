// Points out whose turn it is: a pulsing hex under the figure and an arrow above its head. In a colour that no faction
// and no ground uses, and it moves: both are seen at a glance, also in a crowd.
import type Phaser from "phaser";
import type { Theme } from "../story/types.ts";
import type { Point } from "./hexLayout.ts";
import { toNumber, vectors } from "./paint.ts";

type Graphics = Phaser.GameObjects.Graphics;

/** Milliseconds from one beat to the next. */
const BEAT = 1100;
/** The tip of the arrow above the middle of the hex: clear of the bow above a head. */
const TIP = 64;
const ARROW: readonly Point[] = [
  { x: 0, y: 0 },
  { x: -13, y: -15 },
  { x: -5.5, y: -15 },
  { x: -5.5, y: -25 },
  { x: 5.5, y: -25 },
  { x: 5.5, y: -15 },
  { x: 13, y: -15 },
];

export class TurnMarker {
  private readonly floor: Graphics;
  private readonly arrow: Graphics;
  private readonly theme: Theme;
  private time = 0;

  /** Create it after the ground and before the figures, and call `raise` once those are there. */
  constructor(scene: Phaser.Scene, theme: Theme) {
    this.theme = theme;
    this.floor = scene.add.graphics();
    this.arrow = scene.add.graphics();
    const { highlight, text } = theme.colours;
    const shape = vectors(ARROW);
    this.arrow.lineStyle(5, toNumber(text), 1).strokePoints(shape, true, true);
    this.arrow.fillStyle(toNumber(highlight), 1).fillPoints(shape, true);
  }

  /** The arrow lies over everything, the hex under the figures. */
  raise(): void {
    this.arrow.setDepth(1);
  }

  /** `corners`: of the hex at a given size. Null: nobody to point out. */
  show(
    at: { readonly middle: Point; readonly corners: (scale: number) => Point[] } | null,
    still: boolean,
    passed: number,
  ): void {
    const { floor, arrow } = this;
    floor.clear();
    arrow.setVisible(at !== null);
    if (!at) return;
    this.time = (this.time + passed) % BEAT;
    // Without motion it stays at its strongest
    const beat = still ? 1 : (1 + Math.cos((this.time / BEAT) * 2 * Math.PI)) / 2;
    const { highlight, text } = this.theme.colours;
    const rim = vectors(at.corners(0.94));
    floor.fillStyle(toNumber(highlight), 0.45 + 0.4 * beat).fillPoints(rim, true);
    floor.lineStyle(7, toNumber(text), 1).strokePoints(rim, true, true);
    floor.lineStyle(4, toNumber(highlight), 1).strokePoints(rim, true, true);
    arrow.setPosition(at.middle.x, at.middle.y - TIP - (still ? 0 : 7 * (1 - beat)));
  }
}
