// Draws the ground: hexes as columns, seen from any direction. On the graphics of Phaser or on a canvas, see `Ink`.
import type Phaser from "phaser";
import type { Field } from "../core/map.ts";
import type { Theme } from "../story/types.ts";
import { frontSides, hexCentre, hexCorners, LEVEL, type Point, SLAB } from "./hexLayout.ts";
import { darker, toNumber, vectors } from "./paint.ts";

/** The little that drawing the ground needs. */
export type Ink = {
  readonly fill: (points: readonly Point[], colour: number, alpha: number) => void;
  /** Without `open` the line returns to its start. */
  readonly line: (
    points: readonly Point[],
    width: number,
    colour: number,
    alpha: number,
    open?: true,
  ) => void;
};

export function graphicsInk(graphics: Phaser.GameObjects.Graphics): Ink {
  return {
    fill: (points, colour, alpha) => void graphics.fillStyle(colour, alpha).fillPoints(vectors(points), true),
    line: (points, width, colour, alpha, open) =>
      void graphics.lineStyle(width, colour, alpha).strokePoints(vectors(points), !open, !open),
  };
}

export function canvasInk(context: CanvasRenderingContext2D): Ink {
  const trace = (points: readonly Point[], colour: number, alpha: number) => {
    const paint = `rgba(${colour >> 16},${(colour >> 8) & 0xff},${colour & 0xff},${alpha})`;
    context.fillStyle = context.strokeStyle = paint;
    context.beginPath();
    for (const { x, y } of points) context.lineTo(x, y);
  };
  return {
    fill(points, colour, alpha) {
      trace(points, colour, alpha);
      context.fill();
    },
    line(points, width, colour, alpha, open) {
      trace(points, colour, alpha);
      if (!open) context.closePath();
      context.lineWidth = width;
      context.stroke();
    },
  };
}

/** `faded`: known, but not in sight. These hexes sink into the background. */
export function drawGround(
  ink: Ink,
  fields: Iterable<Field>,
  theme: Theme,
  angle: number,
  faded: (field: Field) => boolean = () => false,
): void {
  // From back to front, so that the sides of a high hex hide what lies behind it
  const sorted = [...fields]
    .map((field) => ({ field, depth: hexCentre(field.hex, 0, angle).y }))
    .sort((a, b) => a.depth - b.depth);
  for (const { field } of sorted) {
    const { hex, terrain, height } = field;
    const look = theme.terrain[terrain];
    if (!look) throw new Error(`The theme has no colours for the terrain ${terrain}`);
    const line = toNumber(look.line);
    const fill = toNumber(look.fill);
    const surface = hexCorners(hex, height, 1, angle);
    drawSides(ink, surface, height, fill, line);
    ink.fill(surface, fill, 1);
    ink.line(surface, 1, line, 0.6);
    // Contour lines, one per step: on a plateau no side shows how high it is
    for (let step = 1; step <= height; step++) {
      ink.line(hexCorners(hex, height, 1 - step * 0.2, angle), 1.5, line, 0.8);
    }
    if (faded(field)) ink.fill(surface, toNumber(theme.colours.background), 0.55);
  }
}

/** The sides that face the player, with a line per level like layers of rock. */
function drawSides(ink: Ink, corners: readonly Point[], height: number, fill: number, line: number): void {
  const down = ({ x, y }: Point, by: number): Point => ({ x, y: y + by });
  const depth = height * LEVEL + SLAB;
  for (const { from, to, facing } of frontSides(corners)) {
    // The light comes from the left of the screen, however the map is turned
    ink.fill([from, to, down(to, depth), down(from, depth)], darker(fill, 0.7 - 0.16 * facing), 1);
    for (let level = 1; level <= height; level++) {
      ink.line([down(from, level * LEVEL), down(to, level * LEVEL)], 1, line, 0.6, true);
    }
    ink.line([from, down(from, depth)], 1, line, 0.6, true);
  }
}
