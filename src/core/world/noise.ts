// Hills and hollows for a generated map. Integers only, so that every browser draws the same map from the same seed.
import type { Rng } from "../rng.ts";

const TOP = 1000;

/**
 * A value from 0 to 999 for each place, row by row: random at the corners of squares `size` wide, and in between a slope
 * from one corner to the next.
 */
export function noise(rng: Rng, columns: number, rows: number, size: number): number[] {
  const wide = Math.ceil(columns / size) + 1;
  const high = Math.ceil(rows / size) + 1;
  const corners = Array.from({ length: wide * high }, () => rng.int(TOP));
  const corner = (column: number, row: number) => corners[row * wide + column] ?? 0;
  const between = (from: number, to: number, at: number) => from * (size - at) + to * at;
  return Array.from({ length: columns * rows }, (_, index) => {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    const [left, above] = [Math.floor(column / size), Math.floor(row / size)];
    const [right, below] = [column % size, row % size];
    const upper = between(corner(left, above), corner(left + 1, above), right);
    const lower = between(corner(left, above + 1), corner(left + 1, above + 1), right);
    return Math.floor(between(upper, lower, below) / (size * size));
  });
}

/** The place of each value if all were in order, from 0. Equal ones keep the order of the list. */
export function ranked(values: readonly number[]): number[] {
  const order = values
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value || a.index - b.index);
  const ranks = Array<number>(values.length).fill(0);
  for (const [rank, { index }] of order.entries()) ranks[index] = rank;
  return ranks;
}
