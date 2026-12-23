// Maps from a seed (GAME_DESIGN §4.2): the ground from noise, then the places by how many days they are away from each
// start, for the hero who begins there. So a swimmer and a walker both have their first spring a day away. What is left
// of a difference is measured, and maps that are not fair enough are thrown away.
// The map becomes part of the game state: what changes here only changes new games.
import type { RecipePlace, WorldDef, WorldRecipeDef } from "../../story/types.ts";
import { groundCost } from "../ground.ts";
import {
  distance,
  fromOffset,
  type Hex,
  type HexKey,
  hexKey,
  type Reached,
  reachable,
  toOffset,
} from "../hex.ts";
import { type FieldMap, readMap } from "../map.ts";
import { createRng, type Rng, seedRng } from "../rng.ts";
import { heroDefOf, type Rules } from "../rules.ts";
import { noise, ranked } from "./noise.ts";

/** So many maps are tried for one seed. */
const TRIES = 60;
/** Percent by which the ways of one faction may be longer than those of another. */
export const FAIR = 8;
/** No two places are closer than this. */
const SPACE = 3;
/** Percent by which the ways to a place in the middle may differ. */
const MIDDLE = 20;
/** How far a start can lie from its spot. */
const JITTER = 2;
const LETTERS = "abcdefghijklmnopqrstuvwxyz";

type Start = WorldRecipeDef["starts"][number] & { readonly hex: Hex };
/** `days`: hundredths of a day to every hex that the hero of this start can ever get to. */
type Sight = { readonly start: Start; readonly days: ReadonlyMap<HexKey, number> };
type Placed = { readonly place: RecipePlace; readonly hex: Hex };
type Draft = { readonly def: WorldDef; readonly gap: number };

/** The same map for the same seed. Throws if the recipe asks for something that does not fit on it. */
export function drawWorld(rules: Rules, recipe: WorldRecipeDef, seed: number): WorldDef {
  let best: Draft | null = null;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const draft = draw(rules, recipe, createRng(seedRng(seed, `map ${attempt}`)));
    if (draft && draft.gap <= FAIR) return draft.def;
    if (draft && (!best || draft.gap < best.gap)) best = draft;
  }
  if (!best) throw new Error(`World ${recipe.id}: no map for seed ${seed}`);
  return best.def;
}

function draw(rules: Rules, recipe: WorldRecipeDef, rng: Rng): Draft | null {
  const starts = startsOf(recipe, rng);
  const map = { id: recipe.id, ...groundOf(recipe, starts, rng) };
  const fields = readMap(map);
  const sights = starts.map((start) => ({ start, days: daysFrom(rules, fields, start) }));
  if (sights.some(({ days }) => starts.some(({ hex }) => !days.has(hexKey(hex))))) return null;
  const placed = placesOf(recipe, fields, sights, rng);
  if (!placed) return null;
  const at = (hex: Hex) => toOffset(hex);
  const { purse, grounds } = recipe;
  const def: WorldDef = {
    ...map,
    purse,
    grounds,
    starts: starts.map(({ hex, faction, slots, buildings, hero, squads }) => ({
      ...{ faction, ...at(hex), slots, buildings, hero, squads },
    })),
    outposts: placed.flatMap(({ place: { outpost }, hex }) => (outpost ? [{ outpost, ...at(hex) }] : [])),
    finds: placed.flatMap(({ place: { find }, hex }) => (find ? [{ find, ...at(hex) }] : [])),
    cities: placed.flatMap(({ place: { city }, hex }) => (city ? [{ ...city, ...at(hex) }] : [])),
    guards: placed.flatMap(({ place: { guard }, hex }) => (guard ? [{ ...guard, ...at(hex) }] : [])),
  };
  return { def, gap: gapOf(recipe, sights, placed) };
}

/** Each faction gets one of the spots by lot. */
function startsOf({ columns, rows, layouts, starts }: WorldRecipeDef, rng: Rng): Start[] {
  const lots = rng.shuffled(rng.pick(layouts));
  const near = (percent: number, size: number) => {
    const wish = Math.floor((percent * size) / 100) + rng.int(2 * JITTER + 1) - JITTER;
    return Math.max(1, Math.min(size - 2, wish));
  };
  return starts.map((start, index) => {
    const [column, row] = lots[index] ?? [50, 50];
    return { ...start, hex: fromOffset(near(column, columns), near(row, rows)) };
  });
}

function groundOf(
  { columns, rows, layers }: WorldRecipeDef,
  starts: readonly Start[],
  rng: Rng,
): Pick<WorldDef, "legend" | "rows"> {
  const names = [
    ...new Set([...layers.flatMap(({ terrain }) => terrain), ...starts.map(({ ground }) => ground)]),
  ];
  const legend = Object.fromEntries(names.map((name, index) => [LETTERS.charAt(index), name]));
  const token = (terrain: string, height: number) => `${LETTERS.charAt(names.indexOf(terrain))}${height}`;
  const [coarse, fine, kinds] = [9, 4, 6].map((size) => noise(rng, columns, rows, size)) as [
    number[],
    number[],
    number[],
  ];
  const far = Math.floor(columns / 2);
  const hexAt = (index: number) => fromOffset(index % columns, Math.floor(index / columns));
  const heights = coarse.map((value, index) => {
    const lifted = starts.map(({ lift, hex }) =>
      Math.trunc((lift * Math.max(0, far - distance(hex, hexAt(index)))) / far),
    );
    return value * 2 + (fine[index] ?? 0) + lifted.reduce((sum, one) => sum + one, 0);
  });
  const [ranks, kindRanks] = [ranked(heights), ranked(kinds)];
  const whole = layers.reduce((sum, { share }) => sum + share, 0);
  const tokens = ranks.map((rank, index) => {
    const home = starts.find(({ hex }) => distance(hex, hexAt(index)) <= 1);
    if (home) return token(home.ground, home.height);
    let below = 0;
    const layer = layers.find(({ share }) => {
      below += share;
      return rank * whole < below * ranks.length;
    });
    const { terrain = [], height = 0 } = layer ?? layers.at(-1) ?? {};
    const kind = Math.floor(((kindRanks[index] ?? 0) * terrain.length) / ranks.length);
    return token(terrain[kind] ?? "", height);
  });
  return {
    legend,
    rows: Array.from({ length: rows }, (_, row) =>
      tokens.slice(row * columns, (row + 1) * columns).join(" "),
    ),
  };
}

function daysFrom(rules: Rules, fields: FieldMap, { hero, hex }: Start): Map<HexKey, number> {
  const { march } = heroDefOf(rules, hero);
  const reached = reachable(hex, Number.MAX_SAFE_INTEGER, (from, to) => {
    const field = fields.get(hexKey(to));
    return field ? groundCost(rules, hero, fields.get(hexKey(from)), field) : null;
  });
  const inDays = ({ cost }: Reached) => Math.floor((cost * 100) / march);
  return new Map([...reached].map(([key, one]) => [key, inDays(one)]));
}

/** Null if there is no room for one of them. */
function placesOf(
  { near, middle }: WorldRecipeDef,
  fields: FieldMap,
  sights: readonly Sight[],
  rng: Rng,
): Placed[] | null {
  const placed: Placed[] = [];
  const isFree = (hex: Hex) =>
    [...sights.map(({ start }) => start), ...placed].every((other) => distance(other.hex, hex) >= SPACE);
  /** Where `fits` says yes to the days of all starts, in their order. */
  const put = (place: RecipePlace, fits: (days: readonly number[]) => boolean): boolean => {
    const found = [...fields.values()].filter(({ hex }) => {
      const days = sights.map((sight) => sight.days.get(hexKey(hex)) ?? null);
      return days.every((day) => day !== null) && fits(days) && isFree(hex);
    });
    if (found.length === 0) return false;
    placed.push({ place, hex: rng.pick(found).hex });
    return true;
  };
  // The middle first: there is less room for it
  for (const place of middle) {
    const even = (days: readonly number[]) =>
      (Math.max(...days) - Math.min(...days)) * 100 <= Math.max(...days) * MIDDLE;
    if (!put(place, even)) return null;
  }
  for (const place of near) {
    const [from, to] = place.way;
    for (const index of sights.keys()) {
      const own = (days: readonly number[]) => {
        const mine = days[index] ?? 0;
        // Clearly closer to this start than to any other
        return mine >= from && mine <= to && days.every((day, at) => at === index || day * 2 >= mine * 3);
      };
      if (!put(place, own)) return null;
    }
  }
  return placed;
}

/** Percent by which the ways of one faction are longer than those of another: to its own places, the middle and the rivals. */
function gapOf({ middle }: WorldRecipeDef, sights: readonly Sight[], placed: readonly Placed[]): number {
  const ways = sights.map(({ days }, index) => {
    const own = placed.filter(
      (_, at) => at < middle.length || (at - middle.length) % sights.length === index,
    );
    const goals = [...own, ...sights.map(({ start }) => start)];
    return goals.reduce((sum, { hex }) => sum + (days.get(hexKey(hex)) ?? 0), 0);
  });
  return Math.floor(((Math.max(...ways) - Math.min(...ways)) * 100) / Math.max(...ways));
}
