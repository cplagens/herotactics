// Boards that are drawn anew for each battle (GAME_DESIGN §6). Everything comes in pairs, one turned half way around the
// middle: each side sees the same board from its own edge, so chance never favours one of them.
import type {
  BoardDef,
  BoardFeatureDef,
  MistDef,
  ReservesDef,
  RhythmDef,
  StrikesDef,
  WindDef,
} from "../../story/types.ts";
import {
  distance,
  fromOffset,
  type Hex,
  type HexKey,
  hexFrom,
  hexKey,
  neighbours,
  toOffset,
} from "../hex.ts";
import type { Field, FieldMap } from "../map.ts";
import { createRng, type Rng, seedRng } from "../rng.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { ZONE } from "../world/deploy.ts";
import type { Strikes } from "./state.ts";
import { drawStrikes } from "./strikes.ts";

/** So many places are tried for each pair before the board goes without it. */
const TRIES = 60;

export type DrawnBoard = {
  readonly board: FieldMap;
  readonly obstacles: Readonly<Record<HexKey, string>>;
  readonly strikes?: Strikes;
  readonly rhythm?: RhythmDef;
  readonly wind?: WindDef;
  readonly mist?: MistDef;
  readonly reserves?: ReservesDef;
  readonly captains?: { readonly shield: number };
  readonly goal?: { readonly hexes: readonly HexKey[]; readonly needed: number };
};
/** What was put on the ground, by hex. */
type Features = ReadonlyMap<HexKey, BoardFeatureDef>;

/** Where a hex lies for whoever looks from the other edge. Exact only with an even number of rows. */
export function turned({ columns, rows }: BoardDef, hex: Hex): Hex {
  const { column, row } = toOffset(hex);
  return fromOffset(columns - 1 - column, rows - 1 - row);
}

/** The same board for the same seed. Both edges stay free, and there are always two ways from one to the other. */
export function drawBoard(rules: Rules, def: BoardDef, seed: number): DrawnBoard {
  const rng = createRng(seedRng(seed, "board"));
  let features: Features = new Map();
  for (const feature of def.features) {
    for (let pairs = between(rng, feature.count); pairs > 0; pairs--) {
      features = withPair(rules, def, features, feature, rng);
    }
  }
  const board = new Map<HexKey, Field>();
  const obstacles: Record<HexKey, string> = {};
  for (const hex of hexesOf(def)) {
    const key = hexKey(hex);
    const feature = features.get(key);
    board.set(key, { hex, terrain: feature?.terrain ?? def.ground, height: feature?.height ?? 0 });
    if (feature?.obstacle) obstacles[key] = feature.obstacle;
  }
  return {
    ...{ board, obstacles },
    ...(def.strikes && { strikes: strikesOn(def, def.strikes, features, seed) }),
    ...(def.captains && { captains: def.captains }),
    ...(def.rhythm && { rhythm: def.rhythm }),
    ...(def.wind && { wind: windOn(def.wind, seed) }),
    ...(def.mist && { mist: def.mist }),
    ...(def.reserves && { reserves: def.reserves }),
    ...(def.circle && { goal: { hexes: circleOf(def).map(hexKey), needed: def.circle.points } }),
  };
}

/** Only where nothing was put: a stone shall not take away what a place is about. Its own numbers, so that the board stays the same. */
function strikesOn(def: BoardDef, strikes: StrikesDef, features: Features, seed: number): Strikes {
  const hexes = new Map(hexesOf(def).map((hex) => [hexKey(hex), hex]));
  const free = new Set([...hexes.keys()].filter((key) => !features.has(key)));
  const hexOf = (key: HexKey) => hexes.get(key) ?? hexFrom(key);
  return drawStrikes(
    strikes,
    free,
    (key) => hexKey(turned(def, hexOf(key))),
    (key) => neighbours(hexOf(key)).map(hexKey),
    createRng(seedRng(seed, "strikes")),
  );
}

/** Begins with any of its ways: otherwise the same side would always have it at their back first. */
function windOn(wind: WindDef, seed: number): WindDef {
  const first = createRng(seedRng(seed, "wind")).int(wind.blows.length);
  return { ...wind, blows: [...wind.blows.slice(first), ...wind.blows.slice(0, first)] };
}

/** The two hexes in the middle and all around them, or the three places instead. The same from both edges. */
export function circleOf(def: BoardDef): Hex[] {
  const row = def.rows / 2 - 1;
  // Every second row is shifted by half a hex: so the two are always neighbours
  const one = fromOffset(Math.floor((def.columns - (row % 2)) / 2), row);
  const middles = [one, turned(def, one)];
  if (def.circle?.apart) {
    const above = fromOffset(Math.floor((def.columns - 1) / 2), 1);
    const ends = [above, turned(def, above)];
    // In the middle only what touches both, otherwise the three would grow together
    return hexesOf(def).filter(
      (hex) =>
        middles.every((middle) => distance(hex, middle) <= 1) || ends.some((end) => distance(hex, end) <= 1),
    );
  }
  return hexesOf(def).filter((hex) => middles.some((middle) => distance(hex, middle) <= 1));
}

const between = (rng: Rng, [least, most]: readonly [number, number]) => least + rng.int(most - least + 1);

const hexesOf = ({ columns, rows }: BoardDef): Hex[] =>
  Array.from({ length: columns * rows }, (_, index) =>
    fromOffset(index % columns, Math.floor(index / columns)),
  );

function withPair(
  rules: Rules,
  def: BoardDef,
  before: Features,
  feature: BoardFeatureDef,
  rng: Rng,
): Features {
  const size = between(rng, feature.size ?? [1, 1]);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const hexes = grown(def, before, feature, size, rng);
    if (!hexes) continue;
    const after = new Map(before);
    const other = feature.turned === undefined ? feature : { ...feature, terrain: feature.turned };
    for (const hex of hexes) after.set(hexKey(hex), feature).set(hexKey(turned(def, hex)), other);
    if (!blocks(rules, feature) || isOpen(rules, def, after)) return after;
  }
  return before;
}

/** Hexes that hang together, null if there is no room. */
function grown(
  def: BoardDef,
  taken: Features,
  { columns, upright }: BoardFeatureDef,
  size: number,
  rng: Rng,
): Hex[] | null {
  const own = new Set<HexKey>();
  const circle = new Set(def.circle ? circleOf(def).map(hexKey) : []);
  const isFree = (hex: Hex) => {
    const { column, row } = toOffset(hex);
    if (circle.has(hexKey(hex))) return false;
    const inside = column >= columns[0] && column < def.columns - columns[0] && row >= 0 && row < def.rows;
    return inside && !taken.has(hexKey(hex)) && !own.has(hexKey(hex)) && !own.has(hexKey(turned(def, hex)));
  };
  const hexes: Hex[] = [];
  let options = [fromOffset(between(rng, columns), rng.int(def.rows))].filter(isFree);
  while (options.length > 0) {
    const hex = rng.pick(options);
    own.add(hexKey(hex));
    hexes.push(hex);
    if (hexes.length === size) return hexes;
    options = (
      upright ? neighbours(hex).filter(({ r }) => r === hex.r + 1) : hexes.flatMap(neighbours)
    ).filter(isFree);
  }
  return null;
}

const blocks = (rules: Rules, { terrain, obstacle }: BoardFeatureDef): boolean =>
  obstacle !== undefined || (terrain !== undefined && terrainDef(rules, terrain).moveCost === null);

/** Nobody is walled in, and no single squad can hold the only way across. */
function isOpen(rules: Rules, def: BoardDef, features: Features): boolean {
  const { next, inside } = gridOf(def);
  const free = next.map((_, index) => {
    const feature = features.get(keyAt(def, index));
    return !feature || !blocks(rules, feature);
  });
  const all = free.filter(Boolean).length;
  // The edges are always free
  const goal = next.length - 1;
  if (walk(next, free, goal, -1).count < all) return false;
  return inside.every((held) => !free[held] || walk(next, free, goal, held).arrived);
}

/** From the first hex to all that can be reached, or only until `goal` if somebody holds one of them. */
function walk(
  next: Grid["next"],
  free: readonly boolean[],
  goal: number,
  held: number,
): { readonly count: number; readonly arrived: boolean } {
  const seen = new Uint8Array(next.length);
  if (held >= 0) seen[held] = 1;
  seen[0] = 1;
  const open = [0];
  for (let at = 0; at < open.length; at++) {
    for (const to of next[open[at] ?? 0] ?? []) {
      if (seen[to] || !free[to]) continue;
      if (to === goal && held >= 0) return { count: open.length, arrived: true };
      seen[to] = 1;
      open.push(to);
    }
  }
  return { count: open.length, arrived: seen[goal] === 1 };
}

/** Hexes as numbers, row by row: each drawing asks many times. `inside`: those where no army stands. */
type Grid = { readonly next: readonly (readonly number[])[]; readonly inside: readonly number[] };
const grids = new Map<string, Grid>();
const keyAt = ({ columns }: BoardDef, index: number) =>
  hexKey(fromOffset(index % columns, Math.floor(index / columns)));

function gridOf(def: BoardDef): Grid {
  const size = `${def.columns} ${def.rows}`;
  const known = grids.get(size);
  if (known) return known;
  const numbers = new Map(hexesOf(def).map((hex, index) => [hexKey(hex), index]));
  const next = hexesOf(def).map((hex) => neighbours(hex).flatMap((to) => numbers.get(hexKey(to)) ?? []));
  const columnOf = (index: number) => index % def.columns;
  const inside = [...numbers.values()].filter(
    (index) => columnOf(index) >= ZONE && columnOf(index) < def.columns - ZONE,
  );
  const grid = { next, inside };
  grids.set(size, grid);
  return grid;
}
