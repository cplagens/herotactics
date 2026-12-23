// Puts the solids of a figure on a canvas: ink outlines and light in three steps, like a painted miniature.
import type { FigureDef, Paint } from "../../story/figure.ts";
import type { Colour } from "../../story/types.ts";
import type { Point } from "../hexLayout.ts";
import type { Moment } from "./pose.ts";
import type { Build } from "./size.ts";
import { type Face, type Solid, solidsOf, standOf } from "./solids.ts";

/** A small picture for menus: the figure alone, looking at the player from the side. */
export function portraitOf(view: Omit<FigureView, "moment" | "heading">, pixels: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = pixels;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas to draw figures on");
  // The tallest reach up to about 50 units
  const scale = pixels / 50;
  context.setTransform(scale, 0, 0, scale, pixels / 2, pixels * 0.86);
  context.lineJoin = "round";
  const heading = view.round ? 0.9 : Math.PI - 0.9;
  paint(context, solidsOf(view.figure, { clip: "idle", time: 0 }, heading, view.build), view.inks);
  return canvas;
}

/** The part of the board a figure may cover, around the middle of its hex. */
export const FRAME = { left: 62, right: 62, top: 82, bottom: 28 };
/** The stand lies a little to the back, to leave the front of the hex to the numbers. */
const BACK = 4;

export type Inks = { readonly faction: Colour; readonly ink: Colour };
export type FigureView = {
  readonly figure: FigureDef;
  readonly moment: Moment;
  /** Where it looks on the screen: 0 = right, clockwise. */
  readonly heading: number;
  readonly round: boolean;
  /** Buildings have none. Missing = there is one. */
  readonly stand?: boolean;
  readonly build: Build;
  readonly inks: Inks;
};

/** `scale`: canvas pixels per unit of the board. */
export function drawFigure(
  context: CanvasRenderingContext2D,
  scale: number,
  { figure, moment, heading, round, stand = true, build, inks }: FigureView,
): void {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.setTransform(scale, 0, 0, scale, FRAME.left * scale, (FRAME.top - BACK) * scale);
  context.lineJoin = "round";
  if (stand) paint(context, standOf(round, heading), inks);
  paint(context, solidsOf(figure, moment, heading, build), inks);
}

function paint(context: CanvasRenderingContext2D, solids: readonly Solid[], { faction, ink }: Inks): void {
  // A thick line around the whole figure first: it stands out from any terrain
  context.strokeStyle = ink;
  context.lineWidth = 2.6;
  for (const { outline, bare } of solids) {
    if (bare) continue;
    trace(context, outline);
    context.stroke();
  }
  for (const { paint, outline, faces, bare } of solids) {
    if (!bare) {
      context.lineWidth = 1.1;
      trace(context, outline);
      context.stroke();
    }
    const colour = paint === "faction" ? faction : paint;
    for (const face of faces) {
      trace(context, face.points);
      context.fillStyle = fillOf(context, face, colour);
      context.fill();
    }
  }
}

function trace(context: CanvasRenderingContext2D, points: readonly Point[]): void {
  context.beginPath();
  for (const { x, y } of points) context.lineTo(x, y);
  context.closePath();
}

function fillOf(context: CanvasRenderingContext2D, { light }: Face, colour: Paint): string | CanvasGradient {
  if (typeof light === "number") return shade(colour, light);
  const { from, to } = light;
  const gradient = context.createLinearGradient(from.x, from.y, to.x, to.y);
  // Hard steps with a narrow transition: drawn, not rendered
  for (const [at, amount] of [
    [0.22, 0.95],
    [0.3, 0.6],
    [0.62, 0.6],
    [0.7, 0.2],
  ] as const) {
    gradient.addColorStop(at, shade(colour, amount));
  }
  return gradient;
}

const shades = new Map<string, string>();
/** 0.6 is the colour itself, less is darker and colder, more lighter and warmer. */
function shade(colour: Paint, light: number): string {
  const step = Math.round(light * 20);
  const key = `${colour}${step}`;
  let result = shades.get(key);
  if (!result) {
    const amount = step / 20 - 0.6;
    const target = amount < 0 ? [38, 36, 62] : [255, 246, 222];
    const part = Math.abs(amount) * 0.8;
    const channels = [1, 3, 5].map((start, index) => {
      const value = Number.parseInt(colour.slice(start, start + 2), 16);
      return Math.round(value + ((target[index] as number) - value) * part);
    });
    result = `rgb(${channels.join(",")})`;
    shades.set(key, result);
  }
  return result;
}
