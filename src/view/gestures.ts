// Turns pointers into gestures: drag, pinch, tap, hover. Knows neither Phaser nor the map, so it can be tested.
import type { Point } from "./hexLayout.ts";

export type GestureHandlers = {
  /** One finger or the mouse moved by `dx`, `dy`. */
  readonly onPan: (dx: number, dy: number) => void;
  /** Two fingers: `factor` > 1 when they move apart, around `at`. */
  readonly onZoom: (at: Point, factor: number) => void;
  readonly onTap: (at: Point) => void;
};

/** Below this distance a touch is a tap: a finger never lies quite still. CSS pixels. */
const TAP_SLOP = 8;

export class Gestures {
  private readonly held = new Map<number, Point>();
  private start: Point = { x: 0, y: 0 };
  /** Once moved or joined by a second finger, the gesture cannot become a tap any more. */
  private moved = false;
  private readonly handlers: GestureHandlers;

  constructor(handlers: GestureHandlers) {
    this.handlers = handlers;
  }

  get active(): boolean {
    return this.held.size > 0;
  }

  down(id: number, at: Point): void {
    if (this.held.size === 0) {
      this.start = at;
      this.moved = false;
    } else {
      this.moved = true;
    }
    this.held.set(id, at);
  }

  move(id: number, at: Point): void {
    const before = this.held.get(id);
    if (!before) return;
    if (this.held.size === 1) {
      if (!this.moved && length(this.start, at) < TAP_SLOP) return;
      this.moved = true;
      this.held.set(id, at);
      this.handlers.onPan(at.x - before.x, at.y - before.y);
      return;
    }
    const other = [...this.held].find(([key]) => key !== id)?.[1];
    this.held.set(id, at);
    if (!other) return;
    this.handlers.onPan((at.x - before.x) / 2, (at.y - before.y) / 2);
    const middle = { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 };
    this.handlers.onZoom(middle, Math.max(1, length(at, other)) / Math.max(1, length(before, other)));
  }

  /** `cancelled`: the browser took the touch away, for example for a system gesture. */
  up(id: number, at: Point, cancelled = false): void {
    if (!this.held.delete(id)) return;
    if (!this.moved && !cancelled) this.handlers.onTap(at);
  }
}

function length(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
