// Draws the map of a story and lets the player look around and pick a hex.
import Phaser from "phaser";
import { type Hex, hexKey, sameHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Colour, Theme } from "../story/types.ts";
import { Gestures } from "./gestures.ts";
import { type Box, boundsOf, hexAt, hexCorners, type Point } from "./hexLayout.ts";
import { clamp, fit, pan, type Size, toWorld, type Viewport, zoomAt } from "./viewport.ts";

export type MapSceneOptions = {
  readonly fields: FieldMap;
  readonly theme: Theme;
  /** Canvas pixels per CSS pixel. */
  readonly pixelRatio: number;
  /** Null: the player tapped beside the map. */
  readonly onPick: (field: Field | null) => void;
};

const KEY_PAN_PER_SECOND = 700;
const KEY_ZOOM_PER_SECOND = 3;

type Keys = Record<
  "left" | "right" | "up" | "down" | "plus" | "minus" | "numPlus" | "numMinus",
  { isDown: boolean }
>;

export class MapScene extends Phaser.Scene {
  private readonly options: MapSceneOptions;
  private readonly bounds: Box;
  private viewport: Viewport = { x: 0, y: 0, zoom: 1 };
  private marks: Phaser.GameObjects.Graphics | null = null;
  private keys: Keys | null = null;
  private hovered: Hex | null = null;
  private picked: Hex | null = null;

  constructor(options: MapSceneOptions) {
    super("map");
    this.options = options;
    this.bounds = boundsOf([...options.fields.values()].map((field) => field.hex));
  }

  create(): void {
    this.drawFields();
    this.marks = this.add.graphics();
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

  private drawFields(): void {
    const graphics = this.add.graphics();
    const { fields, theme } = this.options;
    for (const { hex, terrain, height } of fields.values()) {
      const look = theme.terrain[terrain];
      if (!look) throw new Error(`The theme has no colours for the terrain ${terrain}`);
      const line = toNumber(look.line);
      graphics.fillStyle(toNumber(look.fill), 1);
      graphics.fillPoints(vectors(hexCorners(hex)), true);
      graphics.lineStyle(1, line, 0.6);
      graphics.strokePoints(vectors(hexCorners(hex)), true, true);
      // Height as contour lines, one per step: readable without colour and in every look
      graphics.lineStyle(1.5, line, 0.8);
      for (let step = 1; step <= height; step++) {
        graphics.strokePoints(vectors(hexCorners(hex, 1 - step * 0.2)), true, true);
      }
    }
  }

  private drawMarks(): void {
    const { colours } = this.options.theme;
    const marks = this.marks;
    if (!marks) return;
    marks.clear();
    if (this.hovered) {
      marks.lineStyle(2, toNumber(colours.text), 0.7);
      marks.strokePoints(vectors(hexCorners(this.hovered, 0.94)), true, true);
    }
    if (this.picked) {
      // A light and a dark line together stand out from any terrain
      marks.lineStyle(7, toNumber(colours.surface), 1);
      marks.strokePoints(vectors(hexCorners(this.picked, 0.94)), true, true);
      marks.lineStyle(4, toNumber(colours.accent), 1);
      marks.strokePoints(vectors(hexCorners(this.picked, 0.94)), true, true);
    }
  }

  private listen(): void {
    const { pixelRatio, onPick } = this.options;
    const at = (pointer: Phaser.Input.Pointer): Point => ({
      x: pointer.x / pixelRatio,
      y: pointer.y / pixelRatio,
    });
    const gestures = new Gestures({
      onPan: (dx, dy) => this.show(pan(this.viewport, dx, dy)),
      onZoom: (point, factor) => this.zoom(point, factor),
      onTap: (point) => {
        const field = this.fieldAt(point);
        this.picked = field?.hex ?? null;
        this.drawMarks();
        onPick(field);
      },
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
      if (!pointer.wasTouch && !gestures.active) this.hover(this.fieldAt(at(pointer))?.hex ?? null);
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
    const { pixelRatio } = this.options;
    return { width: this.scale.width / pixelRatio, height: this.scale.height / pixelRatio };
  }

  private fieldAt(point: Point): Field | null {
    const hex = hexAt(toWorld(this.viewport, this.screen(), point));
    return this.options.fields.get(hexKey(hex)) ?? null;
  }

  private hover(hex: Hex | null): void {
    if (hex === this.hovered || (hex && this.hovered && sameHex(hex, this.hovered))) return;
    this.hovered = hex;
    this.drawMarks();
  }

  private zoom(point: Point, factor: number): void {
    this.show(zoomAt(this.viewport, this.screen(), this.bounds, point, factor));
  }

  private show(viewport: Viewport): void {
    this.viewport = clamp(viewport, this.bounds);
    const { x, y, zoom } = this.viewport;
    this.cameras.main.setZoom(zoom * this.options.pixelRatio).centerOn(x, y);
  }
}

function toNumber(colour: Colour): number {
  return Number.parseInt(colour.slice(1), 16);
}

// Phaser's types ask for its own vectors
function vectors(points: readonly Point[]): Phaser.Math.Vector2[] {
  return points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
}
