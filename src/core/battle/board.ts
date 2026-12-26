// Boards that are drawn anew for each battle (GAME_DESIGN §6). Everything comes in pairs, one turned half way around the
// middle: each side sees the same board from its own edge, so chance never favours one of them.
import type { BoardDef, BoardFeatureDef } from "../../story/types.ts";
import {
  distance,
  findPath,
  fromOffset,
  type Hex,
  type HexKey,
  hexKey,
  neighbours,
  reachable,
  toOffset,
} from "../hex.ts";
import type { Field, FieldMap } from "../map.ts";
import { createRng, type Rng, seedRng } from "../rng.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { ZONE } from "../world/deploy.ts";

/** So many places are tried for each pair before the board goes without it. */
const TRIES = 60;

export type DrawnBoard = {
  readonly board: FieldMap;
  readonly obstacles: Readonly<Record<HexKey, string>>;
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
  if (!def.circle) return { board, obstacles };
  return { board, obstacles, goal: { hexes: circleOf(def).map(hexKey), needed: def.circle.points } };
}

/** The two hexes in the middle and all around them, the same from both edges. */
export function circleOf(def: BoardDef): Hex[] {
  const row = def.rows / 2 - 1;
  // Every second row is shifted by half a hex: so the two are always neighbours
  const one = fromOffset(Math.floor((def.columns - (row % 2)) / 2), row);
  const middles = [one, turned(def, one)];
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
    for (const hex of hexes) after.set(hexKey(hex), feature).set(hexKey(turned(def, hex)), feature);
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
  const free = new Set(
    hexesOf(def)
      .map(hexKey)
      .filter((key) => {
        const feature = features.get(key);
        return !feature || !blocks(rules, feature);
      }),
  );
  const step = (_: Hex, to: Hex) => (free.has(hexKey(to)) ? 1 : null);
  // The edges are always free
  const [from, to] = [fromOffset(0, 0), fromOffset(def.columns - 1, def.rows - 1)];
  if (reachable(from, Number.MAX_SAFE_INTEGER, step).size < free.size) return false;
  return (findPath(from, to, step)?.hexes ?? []).every((held) => {
    const { column } = toOffset(held);
    if (column < ZONE || column >= def.columns - ZONE) return true;
    const key = hexKey(held);
    return findPath(from, to, (at, next) => (hexKey(next) === key ? null : step(at, next))) !== null;
  });
}
