// Draws the ground: hexes as columns, seen from any direction. On the graphics of Phaser or on a canvas, see `Ink`.
import type Phaser from "phaser";
import type { Field, FieldMap } from "../core/map.ts";
import type { TerrainLook, Theme } from "../story/types.ts";
import { frontSides, hexCentre, hexCorners, LEVEL, type Point, project, SLAB } from "./hexLayout.ts";
import { darker, lighter, toNumber, vectors } from "./paint.ts";
import { chance, strokesOf } from "./textures.ts";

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

/**
 * `faded`: known, but not in sight. These hexes sink into the background. `all`: the whole map, because textures run on
 * from hex to hex.
 */
export function drawGround(
  ink: Ink,
  fields: Iterable<Field>,
  all: FieldMap,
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
    const fill = shadeOf(field, look);
    const surface = hexCorners(hex, height, 1, angle);
    drawSides(ink, surface, height, fill, line);
    ink.fill(surface, fill, 1);
    ink.line(surface, 1, line, 0.6);
    // `Waves` draws those that move
    if (look.texture && (look.texture !== "waves" || faded(field))) {
      drawTexture(ink, field, all, look, angle);
    }
    // Contour lines, one per step: on a plateau no side shows how high it is
    for (let step = 1; step <= height; step++) {
      ink.line(hexCorners(hex, height, 1 - step * 0.2, angle), 1.5, line, 0.8);
    }
    if (faded(field)) ink.fill(surface, toNumber(theme.colours.background), 0.55);
  }
}

/** No two hexes quite alike. Water is one surface. */
function shadeOf({ hex }: Field, { fill, texture }: TerrainLook): number {
  return darker(toNumber(fill), texture === "waves" ? 1 : 0.955 + 0.045 * chance(hex.q, hex.r, 0));
}

function drawTexture(ink: Ink, field: Field, all: FieldMap, look: TerrainLook, angle: number): void {
  if (!look.texture) return;
  const colours = { light: lighter(toNumber(look.fill), 0.45), dark: toNumber(look.line) };
  for (const { points, tone, solid } of strokesOf(look.texture, field, all, angle)) {
    const seen = points.map((point) => project(point, angle));
    if (solid) ink.fill(seen, colours[tone], tone === "light" ? 0.6 : 0.3);
    // Quiet: figures and marks have to stand out from it
    if (solid) ink.line(seen, 1, colours.dark, 0.5);
    else ink.line(seen, 1.2, colours[tone], tone === "light" ? 0.75 : 0.42, true);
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
