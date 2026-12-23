// Seeded random numbers: the only source of chance in core and ai (ARCHITECTURE §5).
// The algorithm (sfc32) and the way each method draws are part of the save format: changing them changes every
// replay and every generated map.

/** Four unsigned 32-bit integers. Plain JSON, part of the game state. */
export type RngState = readonly [number, number, number, number];

export type Rng = {
  /** Integer from 0 to `below` - 1, all equally likely. */
  int(below: number): number;
  pick<T>(items: readonly T[]): T;
  /** A new array in random order. */
  shuffled<T>(items: readonly T[]): T[];
  /** Put this back into the game state after drawing, otherwise the same numbers come again. */
  state(): RngState;
};

const UINT32 = 2 ** 32;

/** Start state for one area ("map", "world", …). Areas with the same seed are independent of each other. */
export function seedRng(seed: number, area: string): RngState {
  if (!Number.isInteger(seed) || seed < 0 || seed >= UINT32) {
    throw new RangeError(`Seed ${seed} is not an unsigned 32-bit integer`);
  }
  const state: Mutable = [seed, hashText(area), 0, 1];
  // The first numbers of similar seeds resemble each other; skip them
  for (let i = 0; i < 16; i++) next(state);
  return state;
}

/** A generator that continues from `start`. Works on a copy: `apply` must not change its input. */
export function createRng(start: RngState): Rng {
  const state: Mutable = [...start];

  const int = (below: number): number => {
    if (!Number.isInteger(below) || below < 1 || below > UINT32) {
      throw new RangeError(`Cannot draw a number below ${below}`);
    }
    // Draw again in the incomplete last block, where `%` would prefer small numbers
    const limit = UINT32 - (UINT32 % below);
    let value = next(state);
    while (value >= limit) value = next(state);
    return value % below;
  };

  return {
    int,
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new RangeError("Cannot pick from an empty list");
      return items[int(items.length)] as T;
    },
    shuffled<T>(items: readonly T[]): T[] {
      const result = [...items];
      for (let i = result.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [result[i], result[j]] = [result[j] as T, result[i] as T];
      }
      return result;
    },
    state: () => [...state],
  };
}

/** The state for the next decision. Unlike drawing on, it shares no numbers with what was drawn from `start`. */
export function nextRandom(start: RngState): RngState {
  return seedRng(createRng(start).int(UINT32), "next");
}

type Mutable = [number, number, number, number];

/** One step of sfc32 (Chris Doty-Humphrey, public domain). Changes `state`. */
function next(state: Mutable): number {
  const [a, b, c, counter] = state;
  const result = (a + b + counter) >>> 0;
  state[0] = (b ^ (b >>> 9)) >>> 0;
  state[1] = (c + (c << 3)) >>> 0;
  state[2] = (((c << 21) | (c >>> 11)) + result) >>> 0;
  state[3] = (counter + 1) >>> 0;
  return result;
}

/** FNV-1a, 32 bit. */
function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}
