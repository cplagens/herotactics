// What the ground is made of, as strokes on it: sand has ripples, a salt pan cracks. Places are on the ground, not on
// the screen, so that a texture turns and tilts with the map. Only what stands up faces the player, and waves always
// roll across the screen. `angle`: how the map is turned. Chance comes from the place: the same hex always looks
// the same. Lines run on from hex to hex where the ground is the same.
import { type Hex, hexKey, sameHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { GroundTexture } from "../story/types.ts";
import { HEX_SIZE, hexOn, LEVEL, type Point, type Spot, spotOf } from "./hexLayout.ts";

export type Stroke = {
  readonly points: readonly Spot[];
  /** Lighter or darker than the ground. */
  readonly tone: "light" | "dark";
  /** A body with an outline, such as a stone. */
  readonly solid?: true;
};

/** A line along the crest of a wave. `phases`: how far each point is in the swell, in radians. */
export type Crest = {
  readonly row: number;
  readonly points: readonly Spot[];
  readonly phases: readonly number[];
};

const TURN = 2 * Math.PI;

/** From 0 to 1, always the same for the same numbers. */
export function chance(a: number, b: number, salt: number): number {
  let bits = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1);
  bits = Math.imul(bits ^ (bits >>> 15), 0x85ebca6b);
  bits = Math.imul(bits ^ (bits >>> 13), 0xc2b2ae35);
  return ((bits ^ (bits >>> 16)) >>> 0) / 2 ** 32;
}

export function strokesOf(texture: GroundTexture, field: Field, fields: FieldMap, angle: number): Stroke[] {
  switch (texture) {
    case "ripples":
      return rowsOn(field, fields, { spacing: 7, step: 5, gaps: 0.3 }).map(({ row, xs }) => ({
        points: xs.map((x) => ({
          x,
          y: row * 7 + 1.8 * Math.sin(x * 0.13 + row * 1.9),
          height: field.height,
        })),
        tone: row % 2 === 0 ? "dark" : "light",
      }));
    case "waves":
      return crestsOf(field, fields, angle).map(({ row, points, phases }) => ({
        points: points.map((point, index) => ({
          ...point,
          height: point.height + (1.7 * Math.sin(phases[index] ?? 0)) / LEVEL,
        })),
        tone: toneOf(row),
      }));
    case "cracks":
      return cracks(field, fields);
    case "plates":
      return plates(field, fields);
    case "branches":
      return scattered(field.hex, 6).flatMap((spot, index) => branch(field, spot, index, angle));
    case "stones":
      return scattered(field.hex, 6).map((spot, index) => stone(field, spot, index));
    case "reeds":
    case "barbs":
      return [
        ...rowsOn(field, fields, { spacing: 10, step: 6, gaps: 0.65 }).map(({ row, xs }) => ({
          points: xs.map((x) => ({ x, y: row * 10 + Math.sin(x * 0.2 + row), height: field.height })),
          tone: "light" as const,
        })),
        ...scattered(field.hex, 4).flatMap((spot, index) => tuft(field, spot, index, angle)),
      ];
  }
}

const WAVES = { spacing: 8, step: 6, gaps: 0.3 };

/** Every third crest is a shadow. */
export const toneOf = (row: number) => (row % 3 === 0 ? "dark" : "light");

/** Still water, as lines that `Waves` then moves. */
export function crestsOf(field: Field, fields: FieldMap, angle: number): Crest[] {
  return rowsOn(field, fields, WAVES, angle).map(({ row, xs }) => ({
    row,
    points: xs.map((x) => ({ ...turnedBack(x, row * WAVES.spacing, angle), height: field.height })),
    phases: xs.map((x) => x * 0.17 + chance(row, 0, 5) * TURN),
  }));
}

type Rows = { readonly spacing: number; readonly step: number; readonly gaps: number };

/** The place on the ground that lies at `x`, `y` once the map is turned. */
function turnedBack(x: number, y: number, angle: number): Point {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return { x: x * cos + y * sin, y: y * cos - x * sin };
}

/**
 * Pieces of parallel lines across the whole map that begin on this hex. `gaps`: the part that is left out. They run from left to right on a map turned by `angle`,
 * and `xs` are places on such a map.
 */
function rowsOn(field: Field, fields: FieldMap, { spacing, step, gaps }: Rows, angle = 0) {
  const middle = spotOf(field.hex);
  const { x, y } = turnedBack(middle.x, middle.y, -angle);
  const found: { row: number; xs: number[] }[] = [];
  for (let row = Math.ceil((y - HEX_SIZE) / spacing); row * spacing <= y + HEX_SIZE; row++) {
    let xs: number[] = [];
    for (let n = Math.floor((x - HEX_SIZE) / step); n * step <= x + HEX_SIZE; n++) {
      // About five steps at a time, so that no line runs through the whole map
      const drawn = chance(Math.floor((n + row * 3) / 5), row, 1) >= gaps;
      const [from, to] = [n * step, (n + 1) * step];
      const [start, end] = [from, to].map((at) => turnedBack(at, row * spacing, angle)) as [Point, Point];
      if (drawn && begins(field, start) && goesOn(field, fields, end)) {
        if (xs.length === 0) found.push({ row, xs });
        xs.push(...(xs.length === 0 ? [from, to] : [to]));
      } else xs = [];
    }
  }
  return found;
}

const begins = (field: Field, at: Point) => sameHex(hexOn(at), field.hex);

function goesOn({ terrain, height }: Field, fields: FieldMap, at: Point): boolean {
  const next = fields.get(hexKey(hexOn(at)));
  return next?.terrain === terrain && next.height === height;
}

/** A net of uneven cells, like dried salt: laid like bricks, with every corner pushed a little aside. */
function cracks(field: Field, fields: FieldMap): Stroke[] {
  const corner = (column: number, row: number): Spot => ({
    x: column * 9 + 7 * (chance(column, row, 2) - 0.5),
    y: row * 13 + 9 * (chance(column, row, 3) - 0.5),
    height: field.height,
  });
  return net(field, fields, 9, 13, corner);
}

function plates(field: Field, fields: FieldMap): Stroke[] {
  return net(field, fields, 16, 14, (column, row) => ({ x: column * 16, y: row * 14, height: field.height }));
}

function net(
  field: Field,
  fields: FieldMap,
  width: number,
  depth: number,
  corner: (column: number, row: number) => Spot,
): Stroke[] {
  const { x, y } = spotOf(field.hex);
  const strokes: Stroke[] = [];
  for (let row = Math.floor((y - HEX_SIZE) / depth) - 1; row * depth <= y + HEX_SIZE + depth; row++) {
    for (
      let column = Math.floor((x - HEX_SIZE) / width) - 1;
      column * width <= x + HEX_SIZE + width;
      column++
    ) {
      const from = corner(column, row);
      if (!begins(field, from)) continue;
      const ends = [corner(column + 1, row), ...((column + row) % 2 === 0 ? [corner(column, row + 1)] : [])];
      for (const to of ends) {
        if (goesOn(field, fields, to)) strokes.push({ points: [from, to], tone: "dark" });
      }
    }
  }
  return strokes;
}

/** Places on a hex, spread around its middle and clear of its edge. */
function scattered(hex: Hex, count: number): Point[] {
  const { x, y } = spotOf(hex);
  return Array.from({ length: count }, (_, index) => {
    const angle = ((index + 0.7 * chance(hex.q, hex.r, 10 + index)) / count) * TURN;
    const far = HEX_SIZE * (0.3 + 0.42 * chance(hex.q, hex.r, 30 + index));
    return { x: x + far * Math.cos(angle), y: y + far * Math.sin(angle) };
  });
}

/** Something that stands on the ground: `side` and `up` are pixels on the screen, from where it stands. */
const standing =
  ({ height }: Field, { x, y }: Point, angle: number) =>
  (side: number, up: number): Spot => {
    const aside = turnedBack(side, 0, angle);
    return { x: x + aside.x, y: y + aside.y, height: height + up / LEVEL };
  };

/** A small coral: a stem that forks twice. */
function branch(field: Field, foot: Point, index: number, angle: number): Stroke[] {
  const at = standing(field, foot, angle);
  const size = 5 + 4 * chance(field.hex.q, field.hex.r, 50 + index);
  const wide = size * 0.55;
  const tone = index % 3 === 0 ? "light" : "dark";
  const stem = [at(0, 0), at(0, size)];
  const fork = [at(-wide, size * 0.95), at(0, size * 0.4), at(wide, size * 0.8)];
  return [
    { points: stem, tone },
    { points: fork, tone },
  ];
}

function stone({ hex, height }: Field, { x, y }: Point, index: number): Stroke {
  const size = 3 + 4 * chance(hex.q, hex.r, 70 + index);
  const points = Array.from({ length: 6 }, (_, corner) => {
    const far = size * (0.75 + 0.5 * chance(hex.q + index, hex.r, 90 + corner));
    const angle = (corner / 6) * TURN;
    return { x: x + 1.2 * far * Math.cos(angle), y: y + far * Math.sin(angle), height };
  });
  return { points, tone: index % 2 === 0 ? "light" : "dark", solid: true };
}

/** Three blades of weed. */
function tuft(field: Field, foot: Point, index: number, angle: number): Stroke[] {
  const at = standing(field, foot, angle);
  const size = 5 + 3 * chance(field.hex.q, field.hex.r, 110 + index);
  return [-0.5, 0, 0.5].map((lean) => ({
    points: [at(0, 0), at(lean * size, size * (1 - Math.abs(lean) / 2))],
    tone: "dark",
  }));
}
