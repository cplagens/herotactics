// Draws the ground: hexes as columns, seen from any direction.
import type Phaser from "phaser";
import type { FieldMap } from "../core/map.ts";
import type { Theme } from "../story/types.ts";
import { frontSides, hexCentre, hexCorners, LEVEL, type Point, SLAB } from "./hexLayout.ts";
import { darker, toNumber, vectors } from "./paint.ts";

type Graphics = Phaser.GameObjects.Graphics;

export function drawGround(graphics: Graphics, fields: FieldMap, theme: Theme, angle: number): void {
  graphics.clear();
  // From back to front, so that the sides of a high hex hide what lies behind it
  const sorted = [...fields.values()]
    .map((field) => ({ field, depth: hexCentre(field.hex, 0, angle).y }))
    .sort((a, b) => a.depth - b.depth);
  for (const { field } of sorted) {
    const { hex, terrain, height } = field;
    const look = theme.terrain[terrain];
    if (!look) throw new Error(`The theme has no colours for the terrain ${terrain}`);
    const line = toNumber(look.line);
    const fill = toNumber(look.fill);
    const corners = hexCorners(hex, height, 1, angle);
    drawSides(graphics, corners, height, fill, line);
    const surface = vectors(corners);
    graphics.fillStyle(fill, 1).fillPoints(surface, true);
    graphics.lineStyle(1, line, 0.6).strokePoints(surface, true, true);
    // Contour lines, one per step: on a plateau no side shows how high it is
    graphics.lineStyle(1.5, line, 0.8);
    for (let step = 1; step <= height; step++) {
      graphics.strokePoints(vectors(hexCorners(hex, height, 1 - step * 0.2, angle)), true, true);
    }
  }
}

/** The sides that face the player, with a line per level like layers of rock. */
function drawSides(
  graphics: Graphics,
  corners: readonly Point[],
  height: number,
  fill: number,
  line: number,
): void {
  const down = ({ x, y }: Point, by: number): Point => ({ x, y: y + by });
  const depth = height * LEVEL + SLAB;
  for (const { from, to, facing } of frontSides(corners)) {
    // The light comes from the left of the screen, however the map is turned
    graphics.fillStyle(darker(fill, 0.7 - 0.16 * facing), 1);
    graphics.fillPoints(vectors([from, to, down(to, depth), down(from, depth)]), true);
    graphics.lineStyle(1, line, 0.6);
    for (let level = 1; level <= height; level++) {
      graphics.strokePoints(vectors([down(from, level * LEVEL), down(to, level * LEVEL)]));
    }
    graphics.strokePoints(vectors([from, down(from, depth)]));
  }
}
