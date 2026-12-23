// Moves the waves: short crests that rise and sink where they are. They lie over the ground in a layer of their own, so
// that the ground itself is not drawn again for every picture.
import type Phaser from "phaser";
import { type HexKey, hexKey } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Theme } from "../story/types.ts";
import { fieldAt, type Point, project } from "./hexLayout.ts";
import { lighter, toNumber } from "./paint.ts";
import { crestsOf, toneOf } from "./textures.ts";

/** Radians per millisecond: a swell takes about four seconds. */
const SWELL = (2 * Math.PI) / 4200;
/** How far a crest rises and sinks. */
const RISE = 1.7;
/** Crests come and go more slowly than they rise. */
const GLIMMER = SWELL * 0.6;
/** Further out than this only every second crest is drawn: nobody could tell them apart. */
const FAR = 0.6;
/** Longest crest of a hex, for the edge of the screen. */
const EDGE = 40;
/** No ground is so high that it hides something further behind it. */
const SHADOW = 2;

type Line = {
  readonly row: number;
  readonly points: readonly Point[];
  readonly phases: readonly number[];
  readonly colour: number;
};

export class Waves {
  private readonly theme: Theme;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private lines: Line[] = [];
  private time = 0;
  private stale = true;

  /** Create it after the ground and before the marks. */
  constructor(scene: Phaser.Scene, theme: Theme) {
    this.theme = theme;
    this.graphics = scene.add.graphics();
  }

  /** The ground has changed or lies differently. `faded`: seen once, no longer in sight, so nothing moves there. */
  lay(fields: FieldMap, faded: ReadonlySet<HexKey>, angle: number): void {
    this.lines = [];
    this.stale = true;
    for (const field of fields.values()) {
      const look = this.theme.terrain[field.terrain];
      if (look?.texture !== "waves" || faded.has(hexKey(field.hex))) continue;
      const colours = { light: lighter(toNumber(look.fill), 0.45), dark: toNumber(look.line) };
      const hiding = higherAround(fields, field);
      for (const { row, points, phases } of crestsOf(field, fields, angle)) {
        const seen = points.map((point) => project(point, angle));
        const colour = colours[toneOf(row)];
        for (const [from, to] of inSight(seen, field, hiding, angle)) {
          this.lines.push({ row, colour, points: seen.slice(from, to), phases: phases.slice(from, to) });
        }
      }
    }
  }

  /** `view`: what the camera shows. `zoom`: CSS pixels per unit of the map. */
  flow(passed: number, still: boolean, view: Phaser.Geom.Rectangle, zoom: number): void {
    if (still && !this.stale) return;
    if (!still) this.time += passed;
    // While nothing moves, the camera may still go anywhere: then all of it is drawn, once
    this.stale = false;
    const { graphics, time } = this;
    graphics.clear();
    for (const { row, points, phases, colour } of this.lines) {
      const [first] = points;
      const [beat = 0] = phases;
      if (!first) continue;
      if (!still && (!near(view, first) || (zoom < FAR && row % 2 !== 0))) continue;
      graphics.lineStyle(1.6, colour, 0.55 + 0.25 * Math.sin(time * GLIMMER + beat * 3));
      graphics.beginPath();
      points.forEach(({ x, y }, index) => {
        const lifted = y + RISE * Math.sin((phases[index] ?? 0) - time * SWELL);
        if (index === 0) graphics.moveTo(x, lifted);
        else graphics.lineTo(x, lifted);
      });
      graphics.strokePath();
    }
  }
}

const near = ({ left, right, top, bottom }: Phaser.Geom.Rectangle, { x, y }: Point): boolean =>
  x > left - EDGE && x < right + EDGE && y > top - EDGE && y < bottom + EDGE;

/** The field itself and those near it that could stand in front of it. */
function higherAround(fields: FieldMap, field: Field): FieldMap {
  const found = new Map([[hexKey(field.hex), field]]);
  for (let q = -SHADOW; q <= SHADOW; q++) {
    for (let r = -SHADOW; r <= SHADOW; r++) {
      const key = hexKey({ q: field.hex.q + q, r: field.hex.r + r });
      const other = fields.get(key);
      if (other && other.height > field.height) found.set(key, other);
    }
  }
  return found;
}

/** The parts of a line that no higher ground hides, as from and to for `slice`. */
function inSight(
  line: readonly Point[],
  field: Field,
  hiding: FieldMap,
  angle: number,
): (readonly [number, number])[] {
  if (hiding.size === 1) return [[0, line.length]];
  const parts: (readonly [number, number])[] = [];
  let from = 0;
  for (let index = 0; index <= line.length; index++) {
    const point = line[index];
    const seen = point && fieldAt(hiding, point, angle);
    if (point && (!seen || seen === field)) continue;
    if (index - from > 1) parts.push([from, index]);
    from = index + 1;
  }
  return parts;
}
