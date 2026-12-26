// Hex geometry and pathfinding. Axial coordinates, pointy top, r grows downwards (ARCHITECTURE §5).
// Knows no terrain and no map edge: callers pass both in through a cost function.

export type Hex = { readonly q: number; readonly r: number };

/** Text form of a hex, for keys in maps, sets and the saved state. */
export type HexKey = `${number},${number}`;

/** East first, then counter-clockwise. Index + 3 (mod 6) is the opposite direction. */
export const DIRECTIONS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export function hexKey(hex: Hex): HexKey {
  return `${hex.q},${hex.r}`;
}

export function hexFrom(key: HexKey): Hex {
  const [q = 0, r = 0] = key.split(",").map(Number);
  return { q, r };
}

export function sameHex(a: Hex, b: Hex): boolean {
  return a.q === b.q && a.r === b.r;
}

/**
 * Position in a map written as rows, where every second row (1, 3, …) is shifted half a hex to the right.
 * Only for reading maps: everything else uses axial coordinates.
 */
export function fromOffset(column: number, row: number): Hex {
  return { q: column - Math.floor(row / 2), r: row };
}

/** The other way round: where a hex stands in the rows of a map. */
export const toOffset = ({ q, r }: Hex): { readonly column: number; readonly row: number } => ({
  column: q + Math.floor(r / 2),
  row: r,
});

/** The six hexes around `hex`, in the order of DIRECTIONS. May lie outside the map. */
export function neighbours(hex: Hex): Hex[] {
  return DIRECTIONS.map((step) => ({ q: hex.q + step.q, r: hex.r + step.r }));
}

/** The one of DIRECTIONS that leads closest to `to`, by its place in the list. */
export function headingOf(from: Hex, to: Hex): number {
  const [q, r] = [to.q - from.q, to.r - from.r];
  // Twice the scalar product, so that it stays an integer in the slanted grid
  const along = DIRECTIONS.map((step) => 2 * (q * step.q + r * step.r) + q * step.r + r * step.q);
  return along.indexOf(Math.max(...along));
}

export function distance(a: Hex, b: Hex): number {
  const q = a.q - b.q;
  const r = a.r - b.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}

/**
 * Hexes on the straight line from `a` to `b`, both included. The same hexes in both directions, so that
 * a shot is blocked for both sides or for neither.
 */
export function line(a: Hex, b: Hex): Hex[] {
  const steps = distance(a, b);
  if (steps === 0) return [{ q: a.q, r: a.r }];
  // Points on the line are fractions with this denominator; only the numerators are used.
  // The nudge (+1, +2, -3) settles points that lie exactly between two hexes. It is less than half of the
  // smallest possible distance to such a border (NUDGE_SCALE > 6), so it never moves any other point.
  const NUDGE_SCALE = 12;
  const unit = steps * NUDGE_SCALE;
  const hexes: Hex[] = [];
  for (let i = 0; i <= steps; i++) {
    const q = (a.q * (steps - i) + b.q * i) * NUDGE_SCALE + 1;
    const r = (a.r * (steps - i) + b.r * i) * NUDGE_SCALE + 2;
    hexes.push(roundHex(q, r, unit));
  }
  return hexes;
}

/** The hex that contains the point (q / unit, r / unit). */
export function roundHex(q: number, r: number, unit: number): Hex {
  const s = -q - r;
  const round = (value: number) => Math.floor((2 * value + unit) / (2 * unit));
  const [rq, rr, rs] = [round(q), round(r), round(s)];
  const errorQ = Math.abs(rq * unit - q);
  const errorR = Math.abs(rr * unit - r);
  const errorS = Math.abs(rs * unit - s);
  // The three must add up to 0: derive the one with the largest error. `0 -` avoids a negative zero.
  if (errorQ > errorR && errorQ > errorS) return { q: 0 - rr - rs, r: rr };
  if (errorR > errorS) return { q: rq, r: 0 - rq - rs };
  return { q: rq, r: rr };
}

/**
 * Cost of a step between two neighbours: a positive integer, or null if it is not possible. Must be null
 * outside the map, otherwise the search does not end.
 */
export type StepCost = (from: Hex, to: Hex) => number | null;

export type Reached = { readonly hex: Hex; readonly cost: number; readonly from: Hex | null };
export type Path = { readonly hexes: readonly Hex[]; readonly cost: number };

/** All hexes that cost at most `budget`, the start included. `from` leads back to it on a cheapest path. */
export function reachable(start: Hex, budget: number, stepCost: StepCost): Map<HexKey, Reached> {
  return search(start, stepCost, budget, null);
}

/** A cheapest path of at most `budget` including start and goal, or null. The same input always gives the same path. */
export function findPath(
  start: Hex,
  goal: Hex,
  stepCost: StepCost,
  budget = Number.MAX_SAFE_INTEGER,
): Path | null {
  return pathTo(search(start, stepCost, budget, goal), goal);
}

/** The way to one of the hexes that `reachable` has found. */
export function pathTo(reached: ReadonlyMap<HexKey, Reached>, goal: Hex): Path | null {
  const end = reached.get(hexKey(goal));
  if (!end) return null;
  const hexes: Hex[] = [];
  for (let at: Reached | undefined = end; at; at = at.from ? reached.get(hexKey(at.from)) : undefined) {
    hexes.push(at.hex);
  }
  return { hexes: hexes.reverse(), cost: end.cost };
}

/** Dijkstra. No A*: that needs the cheapest terrain cost, which only the story knows. */
function search(start: Hex, stepCost: StepCost, budget: number, goal: Hex | null): Map<HexKey, Reached> {
  const done = new Map<HexKey, Reached>();
  const best = new Map<HexKey, number>([[hexKey(start), 0]]);
  // Open hexes by cost, first in first out within one cost: that makes the choice between equal paths fixed
  const open = new Map<number, Reached[]>([[0, [{ hex: { q: start.q, r: start.r }, cost: 0, from: null }]]]);
  const costs = [0];

  for (let cost = costs.shift(); cost !== undefined; cost = costs.shift()) {
    const entries = open.get(cost) ?? [];
    open.delete(cost);
    for (const entry of entries) {
      const key = hexKey(entry.hex);
      if (done.has(key)) continue;
      done.set(key, entry);
      if (goal && sameHex(entry.hex, goal)) return done;

      for (const next of neighbours(entry.hex)) {
        const step = stepCost(entry.hex, next);
        if (step === null) continue;
        if (!Number.isSafeInteger(step) || step < 1)
          throw new RangeError(`Step cost ${step} is not a positive integer`);
        const total = cost + step;
        const nextKey = hexKey(next);
        if (total > budget || total >= (best.get(nextKey) ?? Number.POSITIVE_INFINITY)) continue;
        best.set(nextKey, total);
        const reached = { hex: next, cost: total, from: entry.hex };
        const sameCost = open.get(total);
        if (sameCost) {
          sameCost.push(reached);
        } else {
          open.set(total, [reached]);
          insertSorted(costs, total);
        }
      }
    }
  }
  return done;
}

/** Few different costs are open at a time, so a sorted list is enough and a heap is not needed. */
function insertSorted(values: number[], value: number): void {
  let index = values.length;
  while (index > 0 && (values[index - 1] as number) > value) index--;
  values.splice(index, 0, value);
}
