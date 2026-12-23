// How heroes travel (GAME_DESIGN §4.2). Finding a way and walking it are two things: a player plans with what they
// know, the rules walk the path step by step and look around on the way.

import type { RuleError } from "../commands.ts";
import { groundCost } from "../ground.ts";
import {
  distance,
  findPath,
  type Hex,
  hexKey,
  type Path,
  pathTo,
  reachable,
  type StepCost,
  sameHex,
} from "../hex.ts";
import { findBuilding, heroDefOf, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import { explore, knownFields, strangersInSight } from "./sight.ts";
import {
  changeHero,
  cityOn,
  findHero,
  type Hero,
  heroOn,
  outpostOn,
  type WorldState,
  worldFields,
} from "./state.ts";

/** Only over ground the faction knows. Heroes stand in the way of each other. */
function stepCost(rules: Rules, world: WorldState, hero: Hero): StepCost {
  const known = knownFields(rules, world, hero.faction);
  return (from, to) => {
    const field = known.get(hexKey(to));
    if (!field || heroOn(world, to)) return null;
    // Cities of others cannot be entered: there are no sieges yet
    if ((cityOn(world, to)?.faction ?? hero.faction) !== hero.faction) return null;
    return groundCost(rules, hero.unit, known.get(hexKey(from)), field);
  };
}

/** The cheapest way, however many days it takes. */
export function heroPath(rules: Rules, world: WorldState, hero: Hero, to: Hex): Path | null {
  return findPath(hero.hex, to, stepCost(rules, world, hero));
}

/** A way to every hex the hero can still get to today. */
export function heroPathsToday(rules: Rules, world: WorldState, hero: Hero): Path[] {
  const reached = reachable(hero.hex, hero.moves, stepCost(rules, world, hero));
  return [...reached.values()]
    .filter(({ from }) => from !== null)
    .flatMap(({ hex }) => pathTo(reached, hex) ?? []);
}

/** Movement points for a whole day. */
export function marchOf(rules: Rules, world: WorldState, { unit, faction }: Hero): number {
  const own = world.cities.filter((city) => city.faction === faction).flatMap(({ buildings }) => buildings);
  const extra = own.reduce((sum, id) => sum + (findBuilding(rules, id).march ?? 0), 0);
  return heroDefOf(rules, unit).march + extra;
}

/** For each hex of a way the day on which the hero gets there: 0 = today. */
export function daysOnWay(rules: Rules, world: WorldState, hero: Hero, path: readonly Hex[]): number[] {
  const fields = worldFields(rules, world);
  const march = marchOf(rules, world, hero);
  let { moves: left } = hero;
  let day = 0;
  return path.map((hex, index) => {
    const from = path[index - 1];
    const to = fields.get(hexKey(hex));
    if (!from || !to) return day;
    const cost = groundCost(rules, hero.unit, fields.get(hexKey(from)), to) ?? 0;
    if (cost > left) {
      day++;
      left = march;
    }
    left -= cost;
    return day;
  });
}

export type Walk = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** Checks every step: commands may come from another device. */
export function walk(rules: Rules, before: WorldState, hero: Hero, path: readonly Hex[]): Walk | RuleError {
  const { faction } = hero;
  const refusal = pathRefusal(rules, before, hero, path);
  if (refusal) return refusal;
  const fields = worldFields(rules, before);
  const strangers = strangersInSight(rules, before, faction);
  let world = before;
  let { moves } = hero;
  const walked = [hero.hex];
  const taken: WorldEvent[] = [];
  for (const step of path.slice(1)) {
    const from = fields.get(hexKey(walked.at(-1) ?? hero.hex));
    const to = fields.get(hexKey(step));
    const cost = to ? groundCost(rules, hero.unit, from, to) : null;
    if (!to || cost === null || cost > moves || heroOn(world, to.hex)) break;
    moves -= cost;
    walked.push(to.hex);
    world = changeHero(world, hero.id, { hex: to.hex, moves });
    const outpost = outpostOn(world, to.hex);
    if (outpost && outpost.owner !== faction) {
      world = takeOutpost(world, to.hex, faction);
      taken.push({ type: "outpostTaken", faction, outpost: outpost.outpost, hex: to.hex });
    }
    world = explore(rules, world, faction);
    // Someone new: time to think again
    if (hasNew(strangers, strangersInSight(rules, world, faction))) break;
  }
  if (walked.length === 1) return "noMoves";
  const revealed =
    world.explored[faction] !== before.explored[faction] ||
    hasNew(strangers, strangersInSight(rules, world, faction));
  return {
    world,
    events: [{ type: "heroMoved", faction, hero: hero.id, path: walked, moves, revealed }, ...taken],
  };
}

function takeOutpost(world: WorldState, hex: Hex, owner: FactionId): WorldState {
  const outposts = world.outposts.map((one) => (sameHex(one.hex, hex) ? { ...one, owner } : one));
  return { ...world, outposts };
}

function pathRefusal(rules: Rules, world: WorldState, hero: Hero, path: readonly Hex[]): RuleError | null {
  const [start] = path;
  if (!start || path.length < 2 || distance(start, hero.hex) !== 0) return "noWay";
  const costOf = stepCost(rules, world, hero);
  const explored = new Set(world.explored[hero.faction] ?? []);
  for (const [index, to] of path.entries()) {
    const from = path[index - 1];
    if (!from) continue;
    if (distance(from, to) !== 1) return "noWay";
    if (!explored.has(hexKey(to))) return "unexplored";
    if (heroOn(world, to)) return "occupied";
    if (costOf(from, to) === null) return "noWay";
  }
  return null;
}

const hasNew = (before: ReadonlySet<string>, now: ReadonlySet<string>) =>
  [...now].some((id) => !before.has(id));

/** The hero, if `faction` may command them. */
export function ownHero(world: WorldState, id: string): Hero | null {
  const hero = findHero(world, id);
  return hero && hero.faction === world.turn ? hero : null;
}
