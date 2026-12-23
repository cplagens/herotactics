// What map and battlefield share: draws hexes, lets the player look around, and reports hexes pointed at.
import Phaser from "phaser";
import { type Hex, type HexKey, hexKey, sameHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Theme } from "../story/types.ts";
import { Gestures } from "./gestures.ts";
import { drawGround, graphicsInk } from "./ground.ts";
import { hexTowards, isArrow } from "./hexKeys.ts";
import {
  type Box,
  boundsOf,
  fieldAt,
  groundAt,
  hexCentre,
  hexCorners,
  hexOn,
  type Point,
  project,
  type Spot,
  spotOf,
  TURN_STEP,
} from "./hexLayout.ts";
import { toNumber, vectors } from "./paint.ts";
import { clamp, fit, type Insets, pan, type Size, toWorld, type Viewport, zoomAt } from "./viewport.ts";
import { Waves } from "./waves.ts";

export type HexSceneOptions = {
  readonly fields: FieldMap;
  readonly theme: Theme;
  /** Canvas pixels per CSS pixel. */
  readonly pixelRatio: number;
  /** Whether the player wants no animation right now: the map then turns at once. */
  readonly still: () => boolean;
  /** Room at the edges of the screen that buttons lie over, in CSS pixels: the whole map is shown between them. */
  readonly insets?: Insets;
};

/** What the player does with the figure whose turn it is. */
export type CarryHandlers = {
  /** Where the figure stands that is carried from now on, null if it is none. `touches`: whether the finger is on the one there. */
  readonly onGrab: (touches: (hex: Hex) => boolean) => Hex | null;
  /** Another hex lies under the finger. Null: beside the map. */
  readonly onCarry: (hex: Hex | null) => void;
  /** Null: let go without a goal. */
  readonly onDrop: (hex: Hex | null) => void;
};

/** Around the middle of its hex, what belongs to a figure for the finger. World pixels. */
const FIGURE = { side: 26, above: 46, below: 18 };

const KEY_PAN_PER_SECOND = 700;
const KEY_ZOOM_PER_SECOND = 3;
/** Turning: after this many milliseconds about a third of the way is left. */
const TURN_PACE = 90;

const NONE: ReadonlySet<HexKey> = new Set();

/** Draws all fields of the map anew. */
export type Ground = { readonly draw: (fields: FieldMap, angle: number) => void };

type Keys = Record<
  "left" | "right" | "up" | "down" | "plus" | "minus" | "numPlus" | "numMinus",
  { isDown: boolean }
>;

export abstract class HexScene extends Phaser.Scene {
  protected readonly theme: Theme;
  protected readonly pixelRatio: number;
  private fields: FieldMap;
  protected readonly still: () => boolean;
  private bounds: Box;
  private readonly insets: Insets;
  /** The hex under the figure that is being carried. */
  private over: Hex | null = null;
  /** How the map is turned now, and where it is turning to. */
  protected angle = 0;
  private goal = 0;
  private viewport: Viewport = { x: 0, y: 0, zoom: 1 };
  private ground: Ground | null = null;
  private waves: Waves | null = null;
  private marks: Phaser.GameObjects.Graphics | null = null;
  private keys: Keys | null = null;
  private hovered: Hex | null = null;
  /** Where on the screen a way up or down by key has begun. */
  private column: number | null = null;

  constructor(key: string, { fields, theme, pixelRatio, still, insets }: HexSceneOptions) {
    super(key);
    this.fields = fields;
    this.theme = theme;
    this.pixelRatio = pixelRatio;
    this.still = still;
    this.insets = insets ?? { top: 0, bottom: 0 };
    this.bounds = boundsOf(fields.values());
  }

  /** Null: beside the map. */
  protected abstract tapped(field: Field | null): void;
  /** Without them nothing can be carried. */
  protected carry(): CarryHandlers | null {
    return null;
  }
  /** Mouse only, a finger does not hover. Null: the pointer has left the map. */
  protected pointed(_field: Field | null): void {}
  /** Where the arrow keys start from: the chosen hex, or the figure whose turn it is. Null: from the middle. */
  protected abstract cursor(): Hex | null;
  /** A key has led to this hex, which is not yet a tap on it. Null: away from all of them. */
  protected abstract aimed(field: Field | null): void;
  /** Marks that lie on the ground, under everything that stands on it. */
  protected abstract paintMarks(marks: Phaser.GameObjects.Graphics): void;

  create(): void {
    this.ground = this.createGround();
    this.waves = new Waves(this, this.theme);
    this.marks = this.add.graphics();
    this.drawFields();
    this.drawMarks();
    this.listen();
    this.show(fit(this.bounds, this.screen(), this.insets));
  }

  /** Whether the player wants no motion at all, not even of water. */
  protected calm(): boolean {
    return this.still();
  }

  /** Known, but not in sight. */
  protected faded(): ReadonlySet<HexKey> {
    return NONE;
  }

  /** Lies under everything else. A large map brings its own. */
  protected createGround(): Ground {
    const graphics = this.add.graphics();
    return {
      draw: (fields, angle) => {
        graphics.clear();
        drawGround(graphicsInk(graphics), fields.values(), fields, this.theme, angle);
      },
    };
  }

  override update(_time: number, delta: number): void {
    this.moveTurn(delta);
    this.waves?.flow(delta, this.calm(), this.cameras.main.worldView, this.viewport.zoom);
    const keys = this.keys;
    if (!keys) return;
    const seconds = delta / 1000;
    const dx = Number(keys.left.isDown) - Number(keys.right.isDown);
    const dy = Number(keys.up.isDown) - Number(keys.down.isDown);
    if (dx !== 0 || dy !== 0) {
      const step = KEY_PAN_PER_SECOND * seconds;
      this.pan(dx * step, dy * step);
    }
    const closer = Number(keys.plus.isDown || keys.numPlus.isDown);
    const further = Number(keys.minus.isDown || keys.numMinus.isDown);
    if (closer !== further) {
      const { width, height } = this.screen();
      this.zoom({ x: width / 2, y: height / 2 }, KEY_ZOOM_PER_SECOND ** ((closer - further) * seconds));
    }
  }

  /** A key while map or battlefield have the focus. Returns whether it meant something here. */
  press(key: string): boolean {
    // Not drawn yet
    if (!this.marks) return false;
    const from = this.cursor() ?? hexOn(groundAt(this.viewport, this.goal));
    if (isArrow(key)) {
      const x = hexCentre(from, 0, this.goal).x;
      const upright = key === "ArrowUp" || key === "ArrowDown";
      this.column = upright ? (this.column ?? x) : null;
      const next = hexTowards(this.fields, from, key, this.goal, this.column ?? x);
      if (next) {
        this.aimed(this.fields.get(hexKey(next)) ?? null);
        this.lookAt(next, false);
      }
      return true;
    }
    this.column = null;
    if (key === "Enter" || key === " ") this.tapped(this.fields.get(hexKey(from)) ?? null);
    else if (key === "Escape") this.aimed(null);
    else return false;
    return true;
  }

  /** Turns the map by steps of 60°, clockwise if positive. */
  turn(steps: number): void {
    this.goal += steps * TURN_STEP;
    // Another hex will lie under the mouse
    this.hover(null);
  }

  private moveTurn(delta: number): void {
    const left = this.goal - this.angle;
    if (left === 0) return;
    const arrives = this.still() || Math.abs(left) < 0.005;
    const next = arrives ? this.goal : this.angle + left * (1 - Math.exp(-delta / TURN_PACE));
    // The place in the middle of the screen stays there, and the zoom as it is: hexes keep their size for the finger
    const middle = project(groundAt(this.viewport, this.angle), next);
    this.angle = next;
    this.bounds = boundsOf(this.fields.values(), next);
    this.show({ ...this.viewport, ...middle });
    this.redraw();
  }

  /** Everything again, because the map lies differently. */
  protected redraw(): void {
    this.drawFields();
    this.drawMarks();
  }

  /** The same hexes as before, with other terrain or height. */
  protected changeFields(fields: FieldMap): void {
    if (fields === this.fields) return;
    this.fields = fields;
    this.bounds = boundsOf(fields.values(), this.angle);
    this.drawFields();
  }

  /** Puts a hex into the middle if `always`, or if it is further from there than this `part` of the screen. */
  protected lookAt(hex: Hex, always: boolean, zoom = this.viewport.zoom, part = 0.36): void {
    const { x, y } = this.centreOf(hex);
    const { width, height } = this.screen();
    const inside = (from: number, to: number, size: number) => Math.abs(to - from) * zoom < size * part;
    if (!always && inside(this.viewport.x, x, width) && inside(this.viewport.y, y, height)) return;
    this.show({ x, y, zoom });
  }

  protected drawFields(): void {
    this.ground?.draw(this.fields, this.angle);
    this.waves?.lay(this.fields, this.faded(), this.angle);
  }

  protected drawMarks(): void {
    const marks = this.marks;
    if (!marks) return;
    marks.clear();
    if (this.hovered) {
      marks.lineStyle(2, toNumber(this.theme.colours.text), 0.7);
      marks.strokePoints(vectors(this.cornersOf(this.hovered, 0.94)), true, true);
    }
    this.paintMarks(marks);
  }

  /** The middle of a hex, at the height it has on this map. */
  protected centreOf(hex: Hex): Point {
    return this.pointOf(spotOf(hex, this.heightOf(hex)));
  }

  /** Where a place on the ground is seen now. */
  protected pointOf(spot: Spot): Point {
    return project(spot, this.angle);
  }

  protected cornersOf(hex: Hex, scale = 1): Point[] {
    return hexCorners(hex, this.heightOf(hex), scale, this.angle);
  }

  protected heightOf(hex: Hex): number {
    return this.fields.get(hexKey(hex))?.height ?? 0;
  }

  /** A light and a dark line together stand out from any terrain. */
  protected outline(marks: Phaser.GameObjects.Graphics, hex: Hex): void {
    const { surface, accent } = this.theme.colours;
    marks.lineStyle(7, toNumber(surface), 1);
    marks.strokePoints(vectors(this.cornersOf(hex, 0.94)), true, true);
    marks.lineStyle(4, toNumber(accent), 1);
    marks.strokePoints(vectors(this.cornersOf(hex, 0.94)), true, true);
  }

  private listen(): void {
    const { pixelRatio } = this;
    const at = (pointer: Phaser.Input.Pointer): Point => ({
      x: pointer.x / pixelRatio,
      y: pointer.y / pixelRatio,
    });
    const gestures = new Gestures({
      onPan: (dx, dy) => this.pan(dx, dy),
      onZoom: (point, factor) => this.zoom(point, factor),
      onTap: (point) => this.tapped(this.fieldAt(point)),
      onGrab: (point) => {
        this.over = this.carry()?.onGrab((hex) => this.isOnFigure(hex, point)) ?? null;
        return this.over !== null;
      },
      onCarry: (point) => {
        const hex = this.fieldAt(point)?.hex ?? null;
        if (hex === this.over || (hex && this.over && sameHex(hex, this.over))) return;
        this.over = hex;
        this.carry()?.onCarry(hex);
      },
      onDrop: (point) => this.carry()?.onDrop((point && this.fieldAt(point)?.hex) ?? null),
    });
    const events = Phaser.Input.Events;
    const release = (pointer: Phaser.Input.Pointer) =>
      gestures.up(pointer.id, at(pointer), pointer.wasTouch && pointer.wasCanceled);
    // Over a button, say: what lies hidden under it cannot be meant
    const leave = (pointer: Phaser.Input.Pointer) => gestures.up(pointer.id, at(pointer), true);

    // The scene's own input plugin drops these listeners at shutdown
    this.input.on(events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasTouch) this.hover(null);
      if (pointer.wasTouch || pointer.button === 0) gestures.down(pointer.id, at(pointer));
    });
    this.input.on(events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      gestures.move(pointer.id, at(pointer));
      if (!pointer.wasTouch && !gestures.active) this.hover(this.fieldAt(at(pointer)));
    });
    this.input.on(events.POINTER_UP, release);
    this.input.on(events.POINTER_UP_OUTSIDE, leave);
    this.input.on(events.GAME_OUT, () => this.hover(null));
    this.input.on(events.POINTER_WHEEL, (pointer: Phaser.Input.Pointer) => {
      const wheel = pointer.event as unknown as WheelEvent;
      // Firefox counts in lines. Browsers report a pinch on a touchpad as Ctrl + small steps.
      const pixels = wheel.deltaY * (wheel.deltaMode === 1 ? 16 : 1);
      this.zoom(at(pointer), Math.exp(-pixels * (wheel.ctrlKey ? 0.01 : 0.002)));
    });

    const { KeyCodes } = Phaser.Input.Keyboard;
    // No capture: otherwise these keys would no longer work in HTML inputs
    this.keys = (this.input.keyboard?.addKeys(
      {
        left: KeyCodes.LEFT,
        right: KeyCodes.RIGHT,
        up: KeyCodes.UP,
        down: KeyCodes.DOWN,
        plus: KeyCodes.PLUS,
        minus: KeyCodes.MINUS,
        numPlus: KeyCodes.NUMPAD_ADD,
        numMinus: KeyCodes.NUMPAD_SUBTRACT,
      },
      false,
    ) ?? null) as Keys | null;

    const turnBy = (steps: number) => (event: KeyboardEvent) => {
      if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) this.turn(steps);
    };
    this.input.keyboard?.on("keydown-Q", turnBy(-1)).on("keydown-E", turnBy(1));

    // The scale manager belongs to the game and outlives the scene
    const onResize = () => this.show(this.viewport);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
  }

  private screen(): Size {
    const { pixelRatio } = this;
    return { width: this.scale.width / pixelRatio, height: this.scale.height / pixelRatio };
  }

  private fieldAt(point: Point): Field | null {
    return fieldAt(this.fields, toWorld(this.viewport, this.screen(), point), this.angle);
  }

  /** A figure stands taller than its hex, and a finger aims at the figure. */
  private isOnFigure(hex: Hex, point: Point): boolean {
    const at = toWorld(this.viewport, this.screen(), point);
    const { x, y } = this.centreOf(hex);
    return Math.abs(at.x - x) < FIGURE.side && at.y > y - FIGURE.above && at.y < y + FIGURE.below;
  }

  private hover(field: Field | null): void {
    const hex = field?.hex ?? null;
    if (hex === this.hovered || (hex && this.hovered && sameHex(hex, this.hovered))) return;
    this.hovered = hex;
    this.drawMarks();
    this.pointed(field);
  }

  private pan(dx: number, dy: number): void {
    this.show(pan(this.viewport, dx, dy));
  }

  private zoom(point: Point, factor: number): void {
    this.show(zoomAt(this.viewport, this.screen(), this.bounds, point, factor));
  }

  private show(viewport: Viewport): void {
    this.viewport = clamp(viewport, this.bounds);
    const { x, y, zoom } = this.viewport;
    this.cameras.main.setZoom(zoom * this.pixelRatio).centerOn(x, y);
  }
}
