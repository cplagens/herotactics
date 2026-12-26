// What the ground looks like from close by: one picture for each kind of surface, drawn once. All of them are nearly white, because
// the terrain brings the colour, and they fit to themselves at the edges, because the ground repeats them.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import type { Surface } from "../story/types.ts";
import { chance } from "./paint.ts";

/** How much of the ground one picture covers. */
export const PATTERN = 7;
/** A power of two. */
const SIZE = 512;

/** Distances inside a picture of cells, both from 0 to 1: how far into its cell, and which cell it is. */
type Shade = (edge: number, tone: number) => number;

const smooth = (value: number) => value * value * (3 - 2 * value);
const rise = (from: number, to: number, value: number) =>
  smooth(Math.min(1, Math.max(0, (value - from) / (to - from))));

/** Row by row from 0 to 1, fits to itself at the edges. `size`: a power of two. `least`: pixels of the finest grain. */
export function noiseOf(size: number, least = 4): Float32Array {
  const list = new Float32Array(size * size);
  const layers = [
    { cells: size / (4 * least), part: 0.4 },
    { cells: size / (2 * least), part: 0.35 },
    { cells: size / least, part: 0.25 },
  ];
  layers.forEach(({ cells, part }, layer) => {
    const at = (x: number, y: number) => chance(x % cells, y % cells, 11 + layer);
    for (let index = 0; index < list.length; index++) {
      const [x, y] = [((index % size) * cells) / size, (Math.floor(index / size) * cells) / size];
      const [left, top] = [Math.floor(x), Math.floor(y)];
      const [dx, dy] = [smooth(x - left), smooth(y - top)];
      const upper = at(left, top) * (1 - dx) + at(left + 1, top) * dx;
      const lower = at(left, top + 1) * (1 - dx) + at(left + 1, top + 1) * dx;
      list[index] = (list[index] ?? 0) + part * (upper * (1 - dy) + lower * dy);
    }
  });
  return list;
}

/** Stones, plates or floes: each point belongs to the nearest of many middles. Fits to itself as well. */
export function cellsOf(size: number, count: number, jitter: number, shade: Shade): Float32Array {
  const list = new Float32Array(size * size);
  const middle = (column: number, row: number) => {
    const [c, r] = [(column + count) % count, (row + count) % count];
    return [
      column + 0.5 + jitter * (chance(c, r, 21) - 0.5),
      row + 0.5 + jitter * (chance(c, r, 22) - 0.5),
      chance(c, r, 23),
    ] as const;
  };
  for (let index = 0; index < list.length; index++) {
    const [x, y] = [((index % size) * count) / size, (Math.floor(index / size) * count) / size];
    let [first, second, tone] = [9, 9, 0];
    for (let row = Math.floor(y) - 1; row <= Math.floor(y) + 1; row++) {
      for (let column = Math.floor(x) - 1; column <= Math.floor(x) + 1; column++) {
        const [cx, cy, own] = middle(column, row);
        const away = Math.hypot(cx - x, cy - y);
        if (away < first) [first, second, tone] = [away, first, own];
        else if (away < second) second = away;
      }
    }
    list[index] = shade(Math.min(1, second - first), tone);
  }
  return list;
}

type Pen = CanvasRenderingContext2D;

/** Draws something at a place, and again beyond each edge that it could reach across. */
function wrapped(pen: Pen, x: number, y: number, reach: number, draw: () => void): void {
  for (const dx of [-SIZE, 0, SIZE]) {
    for (const dy of [-SIZE, 0, SIZE]) {
      const [left, top] = [x + dx, y + dy];
      if (left < -reach || top < -reach || left > SIZE + reach || top > SIZE + reach) continue;
      pen.save();
      pen.translate(left, top);
      draw();
      pen.restore();
    }
  }
}

/** Brightness from 0 to 1 for each pixel. */
function paint(pen: Pen, values: Float32Array): void {
  const picture = pen.createImageData(SIZE, SIZE);
  values.forEach((value, at) => {
    const bright = 255 * Math.min(1, Math.max(0, value));
    picture.data.set([bright, bright, bright, 255], at * 4);
  });
  pen.putImageData(picture, 0, 0);
}

function dots(pen: Pen, many: number, size: readonly [number, number], colours: readonly string[]): void {
  for (let index = 0; index < many; index++) {
    const radius = size[0] + (size[1] - size[0]) * chance(index, many, 5);
    wrapped(pen, chance(index, many, 3) * SIZE, chance(index, many, 4) * SIZE, radius, () => {
      pen.fillStyle = colours[index % colours.length] ?? "#0000";
      pen.beginPath();
      pen.ellipse(0, 0, radius, radius * 0.7, index, 0, 2 * Math.PI);
      pen.fill();
    });
  }
}

/** Short strokes that all grow about the same way. */
function blades(pen: Pen, many: number, long: readonly [number, number], colours: readonly string[]): void {
  pen.lineCap = "round";
  for (let index = 0; index < many; index++) {
    const length = long[0] + (long[1] - long[0]) * chance(index, many, 6);
    wrapped(pen, chance(index, many, 7) * SIZE, chance(index, many, 8) * SIZE, length, () => {
      pen.strokeStyle = colours[index % colours.length] ?? "#0000";
      pen.lineWidth = 1.2 + 1.6 * chance(index, many, 9);
      pen.rotate((chance(index, many, 10) - 0.5) * 1.5);
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(length * 0.12, -length * 0.6, length * 0.3, -length);
      pen.stroke();
    });
  }
}

const grained = (values: Float32Array, share: number): Float32Array => {
  const grain = noiseOf(SIZE);
  return values.map((value, at) => value * (1 - share + share * (grain[at] ?? 0)));
};
const even = (value: number) => new Float32Array(SIZE * SIZE).fill(value);

const RECIPES: Readonly<Record<Surface, (pen: Pen) => void>> = {
  plain(pen) {
    paint(pen, grained(even(1), 0.18));
    dots(pen, 90, [18, 58], ["#0000000a", "#ffffff16"]);
    dots(pen, 1100, [0.8, 2.6], ["#00000024", "#00000018", "#ffffff40"]);
  },
  blades(pen) {
    paint(pen, grained(even(0.95), 0.2));
    dots(pen, 40, [24, 60], ["#0000000e", "#ffffff14"]);
    blades(pen, 2600, [8, 20], ["#00000030", "#ffffff58", "#00000020", "#fff3a838"]);
  },
  clumps(pen) {
    // Cushions that grow into each other: no gaps, or they would be stones
    const [fine, wide] = [noiseOf(SIZE, 2), noiseOf(SIZE, 10)];
    paint(
      pen,
      even(1).map((_, at) => 0.62 + 0.26 * rise(0.25, 0.75, wide[at] ?? 0) + 0.18 * (fine[at] ?? 0)),
    );
    blades(pen, 900, [4, 9], ["#ffffff34", "#00000024"]);
  },
  slabs(pen) {
    // Joints fainter than the edges of the hexes, or nobody could count the hexes
    paint(
      pen,
      grained(
        cellsOf(SIZE, 7, 0.75, (edge, tone) => (0.76 + 0.24 * rise(0.02, 0.1, edge)) * (0.84 + 0.16 * tone)),
        0.16,
      ),
    );
    dots(pen, 260, [0.8, 2.4], ["#00000030", "#ffffff40"]);
  },
  cobbles(pen) {
    paint(
      pen,
      grained(
        cellsOf(SIZE, 14, 0.9, (edge, tone) => (0.45 + 0.55 * rise(0, 0.4, edge)) * (0.78 + 0.22 * tone)),
        0.16,
      ),
    );
  },
  crust(pen) {
    // Dried out: thin cracks between wide plates
    paint(
      pen,
      grained(
        cellsOf(SIZE, 10, 1, (edge, tone) => (0.55 + 0.45 * rise(0, 0.055, edge)) * (0.9 + 0.1 * tone)),
        0.2,
      ),
    );
    dots(pen, 400, [0.8, 2.2], ["#0000002c", "#ffffff30"]);
  },
  // The other way round: what is between the plates is bright
  embers(pen) {
    paint(
      pen,
      grained(
        cellsOf(SIZE, 8, 1, (edge, tone) => 1 - (0.62 + 0.14 * tone) * rise(0.03, 0.2, edge)),
        0.1,
      ),
    );
  },
  floes(pen) {
    paint(
      pen,
      cellsOf(SIZE, 5, 1, (edge, tone) => 0.8 + 0.06 * tone + 0.2 * (1 - rise(0, 0.035, edge))),
    );
    dots(pen, 60, [14, 44], ["#ffffff1c", "#0000000a"]);
  },
  drifted(pen) {
    // Waves that the wind has left. Whole ones only, or they would not fit at the edges
    const wave = Array.from({ length: SIZE * SIZE }, (_, index) => {
      const [x, y] = [((index % SIZE) * 2 * Math.PI) / SIZE, (Math.floor(index / SIZE) * 2 * Math.PI) / SIZE];
      const bent = 17 * y + 1.6 * Math.sin(2 * x + 0.7) + 0.9 * Math.sin(5 * x + 2 * y);
      return 0.88 + 0.1 * Math.sin(bent) * (0.6 + 0.4 * Math.sin(3 * x + y));
    });
    paint(pen, grained(new Float32Array(wave), 0.1));
    dots(pen, 500, [0.7, 1.6], ["#00000022", "#ffffff40"]);
  },
  soft(pen) {
    const wide = noiseOf(SIZE, 32);
    paint(
      pen,
      even(1).map((_, at) => 0.86 + 0.16 * (wide[at] ?? 0)),
    );
    // It glitters
    dots(pen, 420, [0.7, 1.5], ["#ffffffd0", "#6a90c030"]);
  },
  boards(pen) {
    const wide = SIZE / 8;
    const grain = noiseOf(SIZE, 2);
    paint(
      pen,
      even(1).map((_, at) => {
        const [x, y] = [at % SIZE, Math.floor(at / SIZE)];
        const board = Math.floor(y / wide);
        const joint = Math.floor(chance(board, 2, 31) * SIZE);
        const gap = Math.min(y % wide, wide - 1 - (y % wide), Math.abs(x - joint));
        // Drawn out along the board
        const fibre = grain[y * SIZE + ((Math.floor(x / 9) + board * 40) % SIZE)] ?? 0;
        return (0.4 + 0.6 * rise(0, 5, gap)) * (0.76 + 0.14 * chance(board, 1, 32) + 0.16 * fibre);
      }),
    );
  },
  mesh(pen) {
    paint(
      pen,
      even(1).map((_, at) => {
        const cell = SIZE / 16;
        const [x, y] = [(at % SIZE) % cell, Math.floor(at / SIZE) % cell];
        const bar = Math.min(x, y, cell - x, cell - y);
        return 1 - 0.55 * rise(4, 8, bar);
      }),
    );
    dots(pen, 200, [1, 4], ["#00000020", "#ffffff28"]);
  },
};

const drawn = new Map<Surface, CanvasTexture>();

/** Also good for bumps: what is dark lies deeper. */
export function surfaceOf(surface: Surface): CanvasTexture {
  const known = drawn.get(surface);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const pen = canvas.getContext("2d");
  if (pen) RECIPES[surface](pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  drawn.set(surface, texture);
  return texture;
}

/** From 0 to 1, slowly changing from place to place: wide patches that do not care about hexes. */
export function patchAt(x: number, z: number): number {
  const layer = (scale: number, salt: number) => {
    const [u, v] = [x / scale + 100, z / scale + 100];
    const [left, top] = [Math.floor(u), Math.floor(v)];
    const [dx, dy] = [smooth(u - left), smooth(v - top)];
    const at = (a: number, b: number) => chance(left + a, top + b, salt);
    return (at(0, 0) * (1 - dx) + at(1, 0) * dx) * (1 - dy) + (at(0, 1) * (1 - dx) + at(1, 1) * dx) * dy;
  };
  return 0.65 * layer(5.5, 41) + 0.35 * layer(2.3, 42);
}
