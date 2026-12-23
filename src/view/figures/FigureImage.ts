// A figure as an image of Phaser: drawn on a canvas of its own, and only as often as anyone would notice.
import type Phaser from "phaser";
import { drawFigure, type FigureView, FRAME } from "./draw.ts";

/** Whoever only stands there is drawn this often, in milliseconds: phones have enough to do. */
const CALM = 60;

let count = 0;

export class FigureImage {
  readonly image: Phaser.GameObjects.Image;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly context: CanvasRenderingContext2D;
  private readonly scale: number;
  private drawn: FigureView | null = null;
  private age = 0;

  /** `scale`: canvas pixels per unit of the board. */
  constructor(scene: Phaser.Scene, scale: number) {
    this.scale = scale;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((FRAME.left + FRAME.right) * scale);
    canvas.height = Math.ceil((FRAME.top + FRAME.bottom) * scale);
    // Its pixels go to the graphics card with every picture
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("No canvas to draw figures on");
    this.context = context;
    const key = `figure-${count++}`;
    const texture = scene.textures.addCanvas(key, canvas);
    if (!texture) throw new Error(`The texture ${key} exists already`);
    this.texture = texture;
    this.image = scene.add
      .image(0, 0, key)
      .setScale(1 / scale)
      .setOrigin(FRAME.left / (FRAME.left + FRAME.right), FRAME.top / (FRAME.top + FRAME.bottom));
  }

  /** `calm`: nothing important is happening, so a picture may be left out. */
  show(view: FigureView, calm: boolean, passed: number): void {
    const { drawn } = this;
    this.age += passed;
    const turned = drawn?.heading !== view.heading || drawn.inks.faction !== view.inks.faction;
    if (drawn && !turned) {
      const { clip, time } = drawn.moment;
      if (clip === view.moment.clip && (time === view.moment.time || (calm && this.age < CALM))) return;
    }
    this.drawn = view;
    this.age = 0;
    drawFigure(this.context, this.scale, view);
    this.texture.refresh();
  }
}
