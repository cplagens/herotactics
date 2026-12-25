// Turns pointers into gestures: drag, pinch, tap, and carrying something. Knows neither Phaser nor the map, so it can be tested.
import type { Point } from "./hexLayout.ts";

export type GestureHandlers = {
  /** One finger or the mouse moved by `dx`, `dy`. */
  readonly onPan: (dx: number, dy: number) => void;
  /** Two fingers: `factor` > 1 when they move apart, around `at`. */
  readonly onZoom: (at: Point, factor: number) => void;
  /** Two fingers go round each other: `by` in radians, clockwise on the screen. */
  readonly onTwist?: (at: Point, by: number) => void;
  readonly onTap: (at: Point) => void;
  /** Whether something lies there that can be carried. If so, the drag carries it instead of moving the map. */
  readonly onGrab: (at: Point) => boolean;
  readonly onCarry: (at: Point) => void;
  /** Null: let go without a goal, for example because a second finger came down. */
  readonly onDrop: (at: Point | null) => void;
};

/** Below this distance a touch is a tap: a finger never lies quite still. CSS pixels. */
const TAP_SLOP = 8;
/** Two fingers that only zoom go round each other a little too. Radians. */
const TWIST_SLOP = 0.14;

export class Gestures {
  private readonly held = new Map<number, Point>();
  private start: Point = { x: 0, y: 0 };
  /** Once moved or joined by a second finger, the gesture cannot become a tap any more. */
  private moved = false;
  private carrying = false;
  /** How far two fingers went round each other before it counts. Null: it counts. */
  private twisted: number | null = 0;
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
      this.twisted = 0;
      this.drop(null);
    }
    this.held.set(id, at);
  }

  move(id: number, at: Point): void {
    const before = this.held.get(id);
    if (!before) return;
    if (this.held.size === 1) {
      if (!this.moved) {
        if (length(this.start, at) < TAP_SLOP) return;
        this.carrying = this.handlers.onGrab(this.start);
      }
      this.moved = true;
      this.held.set(id, at);
      if (this.carrying) {
        this.handlers.onCarry(at);
        return;
      }
      this.handlers.onPan(at.x - before.x, at.y - before.y);
      return;
    }
    const other = [...this.held].find(([key]) => key !== id)?.[1];
    this.held.set(id, at);
    if (!other) return;
    this.handlers.onPan((at.x - before.x) / 2, (at.y - before.y) / 2);
    const middle = { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 };
    this.handlers.onZoom(middle, Math.max(1, length(at, other)) / Math.max(1, length(before, other)));
    this.twist(middle, turnOf(before, at, other));
  }

  private twist(middle: Point, by: number): void {
    if (this.twisted !== null) {
      this.twisted += by;
      if (Math.abs(this.twisted) < TWIST_SLOP) return;
      this.twisted = null;
      // From here on, without a jump
      return;
    }
    if (by !== 0) this.handlers.onTwist?.(middle, by);
  }

  /** `cancelled`: it ended outside, or the browser took the touch away, for example for a system gesture. */
  up(id: number, at: Point, cancelled = false): void {
    if (!this.held.delete(id)) return;
    this.drop(cancelled ? null : at);
    if (!this.moved && !cancelled) this.handlers.onTap(at);
  }

  private drop(at: Point | null): void {
    if (!this.carrying) return;
    this.carrying = false;
    this.handlers.onDrop(at);
  }
}

/** The angle from one place to the next as seen from `centre`, the short way round. */
function turnOf(from: Point, to: Point, centre: Point): number {
  const by = Math.atan2(to.y - centre.y, to.x - centre.x) - Math.atan2(from.y - centre.y, from.x - centre.x);
  return by - 2 * Math.PI * Math.round(by / (2 * Math.PI));
}

function length(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
