// What map and battlefield share: draws hexes, lets the player look around, and reports hexes pointed at.
import Phaser from "phaser";
import { type Hex, hexKey, sameHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Colour, Theme } from "../story/types.ts";
import { Gestures } from "./gestures.ts";
import { type Box, boundsOf, fieldAt, hexCentre, hexCorners, LEVEL, type Point, SLAB } from "./hexLayout.ts";
import { clamp, fit, pan, type Size, toWorld, type Viewport, zoomAt } from "./viewport.ts";

export type HexSceneOptions = {
  readonly fields: FieldMap;
  readonly theme: Theme;
  /** Canvas pixels per CSS pixel. */
  readonly pixelRatio: number;
};

const KEY_PAN_PER_SECOND = 700;
const KEY_ZOOM_PER_SECOND = 3;

type Keys = Record<
  "left" | "right" | "up" | "down" | "plus" | "minus" | "numPlus" | "numMinus",
  { isDown: boolean }
>;

export abstract class HexScene extends Phaser.Scene {
  protected readonly theme: Theme;
  protected readonly pixelRatio: number;
  private fields: FieldMap;
  private readonly bounds: Box;
  private viewport: Viewport = { x: 0, y: 0, zoom: 1 };
  private ground: Phaser.GameObjects.Graphics | null = null;
  private marks: Phaser.GameObjects.Graphics | null = null;
  private keys: Keys | null = null;
  private hovered: Hex | null = null;

  constructor(key: string, { fields, theme, pixelRatio }: HexSceneOptions) {
    super(key);
    this.fields = fields;
    this.theme = theme;
    this.pixelRatio = pixelRatio;
    this.bounds = boundsOf(fields.values());
  }

  /** Null: beside the map. */
  protected abstract tapped(field: Field | null): void;
  /** Mouse only, a finger does not hover. Null: the pointer has left the map. */
  protected pointed(_field: Field | null): void {}
  /** Marks that lie on the ground, under everything that stands on it. */
  protected abstract paintMarks(marks: Phaser.GameObjects.Graphics): void;

  create(): void {
    this.ground = this.add.graphics();
    this.marks = this.add.graphics();
    this.drawFields();
    this.drawMarks();
    this.listen();
    this.show(fit(this.bounds, this.screen()));
  }

  override update(_time: number, delta: number): void {
    const keys = this.keys;
    if (!keys) return;
    const seconds = delta / 1000;
    const dx = Number(keys.left.isDown) - Number(keys.right.isDown);
    const dy = Number(keys.up.isDown) - Number(keys.down.isDown);
    if (dx !== 0 || dy !== 0) {
      const step = KEY_PAN_PER_SECOND * seconds;
      this.show(pan(this.viewport, dx * step, dy * step));
    }
    const closer = Number(keys.plus.isDown || keys.numPlus.isDown);
    const further = Number(keys.minus.isDown || keys.numMinus.isDown);
    if (closer !== further) {
      const { width, height } = this.screen();
      this.zoom({ x: width / 2, y: height / 2 }, KEY_ZOOM_PER_SECOND ** ((closer - further) * seconds));
    }
  }

  /** The same hexes as before, with other terrain or height. */
  protected changeFields(fields: FieldMap): void {
    if (fields === this.fields) return;
    this.fields = fields;
    this.drawFields();
  }

  private drawFields(): void {
    const graphics = this.ground;
    if (!graphics) return;
    graphics.clear();
    // From back to front, so that the sides of a high hex hide what lies behind it
    const fields = [...this.fields.values()].sort((a, b) => a.hex.r - b.hex.r);
    for (const { hex, terrain, height } of fields) {
      const look = this.theme.terrain[terrain];
      if (!look) throw new Error(`The theme has no colours for the terrain ${terrain}`);
      const line = toNumber(look.line);
      const fill = toNumber(look.fill);
      const surface = vectors(hexCorners(hex, height));
      drawSides(graphics, hexCorners(hex, height), height, fill, line);
      graphics.fillStyle(fill, 1).fillPoints(surface, true);
      graphics.lineStyle(1, line, 0.6).strokePoints(surface, true, true);
      // Contour lines, one per step: on a plateau no side shows how high it is
      graphics.lineStyle(1.5, line, 0.8);
      for (let step = 1; step <= height; step++) {
        graphics.strokePoints(vectors(hexCorners(hex, height, 1 - step * 0.2)), true, true);
      }
    }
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
    return hexCentre(hex, this.heightOf(hex));
  }

  protected cornersOf(hex: Hex, scale = 1): Point[] {
    return hexCorners(hex, this.heightOf(hex), scale);
  }

  private heightOf(hex: Hex): number {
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
      onPan: (dx, dy) => this.show(pan(this.viewport, dx, dy)),
      onZoom: (point, factor) => this.zoom(point, factor),
      onTap: (point) => this.tapped(this.fieldAt(point)),
    });
    const events = Phaser.Input.Events;
    const release = (pointer: Phaser.Input.Pointer) =>
      gestures.up(pointer.id, at(pointer), pointer.wasTouch && pointer.wasCanceled);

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
    this.input.on(events.POINTER_UP_OUTSIDE, release);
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
    return fieldAt(this.fields, toWorld(this.viewport, this.screen(), point));
  }

  private hover(field: Field | null): void {
    const hex = field?.hex ?? null;
    if (hex === this.hovered || (hex && this.hovered && sameHex(hex, this.hovered))) return;
    this.hovered = hex;
    this.drawMarks();
    this.pointed(field);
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

/** The two sides that face the player, with a line per level like layers of rock. */
function drawSides(
  graphics: Phaser.GameObjects.Graphics,
  corners: readonly Point[],
  height: number,
  fill: number,
  line: number,
): void {
  const [, , right, front, left] = corners;
  if (!right || !front || !left) return;
  const down = ({ x, y }: Point, by: number): Point => ({ x, y: y + by });
  const depth = height * LEVEL + SLAB;
  // Light from the left
  graphics.fillStyle(darker(fill, 0.78), 1);
  graphics.fillPoints(vectors([left, front, down(front, depth), down(left, depth)]), true);
  graphics.fillStyle(darker(fill, 0.62), 1);
  graphics.fillPoints(vectors([front, right, down(right, depth), down(front, depth)]), true);
  graphics.lineStyle(1, line, 0.6);
  for (let level = 1; level <= height; level++) {
    const by = level * LEVEL;
    graphics.strokePoints(vectors([down(left, by), down(front, by), down(right, by)]));
  }
  graphics.lineBetween(front.x, front.y, front.x, front.y + depth);
}

function darker(colour: number, part: number): number {
  const channel = (shift: number) => Math.round(((colour >> shift) & 0xff) * part) << shift;
  return channel(16) | channel(8) | channel(0);
}

export function toNumber(colour: Colour): number {
  return Number.parseInt(colour.slice(1), 16);
}

// Phaser's types ask for its own vectors
export function vectors(points: readonly Point[]): Phaser.Math.Vector2[] {
  return points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
}
