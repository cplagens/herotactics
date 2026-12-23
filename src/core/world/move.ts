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
import { findBuilding, findSkill, heroDefOf, type Rules, unitDef } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { militiaOf, takeCity } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { isBarred, treatyOf } from "./diplomacy.ts";
import { reinforcementsOf } from "./garrison.ts";
import { knownWorld } from "./known.ts";
import { explore, inSight, knownFields, remember, strangersInSight } from "./sight.ts";
import {
  changeHero,
  cityOn,
  findHero,
  guardOn,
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
    if (!field || heroOn(world, to)?.faction === hero.faction) return null;
    if (isBarred(world, to, hero.faction)) return null;
    // Enemies are the end of every way: whoever wants past them has to beat them
    if (isHostile(world, from, hero.faction)) return null;
    return groundCost(rules, hero.unit, known.get(hexKey(from)), field);
  };
}

/** Whether somebody holds this hex against `faction`: entering it means to attack, or to take an empty city. */
export function isHostile(world: WorldState, hex: Hex, faction: FactionId): boolean {
  const holder = guardOn(world, hex) ?? heroOn(world, hex) ?? cityOn(world, hex);
  return holder !== undefined && holder.faction !== faction && !isBarred(world, hex, faction);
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

/** Every hex the hero could ever get to, with what it costs. */
export const heroReach = (rules: Rules, world: WorldState, hero: Hero): ReturnType<typeof reachable> =>
  reachable(hero.hex, Number.MAX_SAFE_INTEGER, stepCost(rules, world, hero));

/** Movement points for a whole day. */
export function marchOf(rules: Rules, world: WorldState, { unit, faction, skills }: Hero): number {
  const own = world.cities.filter((city) => city.faction === faction).flatMap(({ buildings }) => buildings);
  const extra = own.reduce((sum, id) => sum + (findBuilding(rules, id).march ?? 0), 0);
  const learned = skills.reduce((sum, id) => sum + (findSkill(rules, id).march ?? 0), 0);
  return heroDefOf(rules, unit).march + extra + learned;
}

/** For each hex of a way the day on which the hero gets there: 0 = today. Counts with the ground of that day. */
export function daysOnWay(rules: Rules, world: WorldState, hero: Hero, path: readonly Hex[]): number[] {
  const march = marchOf(rules, world, hero);
  let { moves: left } = hero;
  let day = 0;
  return path.map((hex, index) => {
    const from = path[index - 1];
    if (!from) return day;
    const costNow = () => {
      const fields = worldFields(rules, world, world.day + day);
      const to = fields.get(hexKey(hex));
      return (to && groundCost(rules, hero.unit, fields.get(hexKey(from)), to)) ?? 0;
    };
    if (costNow() > left) {
      day++;
      left = march;
    }
    left -= costNow();
    return day;
  });
}

export type Walk = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** Checks every step: commands may come from another device. */
export function walk(rules: Rules, before: WorldState, hero: Hero, path: readonly Hex[]): Walk | RuleError {
  const { faction } = hero;
  // What is not in sight may be different by now: they find out on the way
  const refusal = pathRefusal(rules, knownWorld(rules, before, faction), hero, path);
  if (refusal) return refusal;
  const fields = worldFields(rules, before);
  const strangers = strangersInSight(rules, before, faction);
  let world = before;
  let { moves } = hero;
  const walked = [hero.hex];
  const found: WorldEvent[] = [];
  let surprised = false;
  for (const step of path.slice(1)) {
    const from = fields.get(hexKey(walked.at(-1) ?? hero.hex));
    const to = fields.get(hexKey(step));
    const cost = to ? groundCost(rules, hero.unit, from, to) : null;
    if (!to || cost === null || cost > moves || heroOn(world, to.hex)?.faction === faction) break;
    if (isBarred(world, to.hex, faction)) break;
    moves -= cost;
    const attacked = attack(rules, changeHero(world, hero.id, { moves }), hero, to.hex);
    if (attacked) {
      // The step is paid for, but they get there only if they win
      world = attacked.world;
      found.push(...attacked.events);
      break;
    }
    walked.push(to.hex);
    const entered = enter(rules, world, hero, to.hex, moves);
    world = entered.world;
    found.push(...entered.events);
    surprised ||= remember(before, faction, inSight(rules, world, faction)) !== before;
    // Someone new: time to think again
    if (hasNew(strangers, strangersInSight(rules, world, faction))) break;
  }
  if (walked.length === 1 && !world.clash) return "noMoves";
  const revealed =
    surprised ||
    world.explored[faction] !== before.explored[faction] ||
    hasNew(strangers, strangersInSight(rules, world, faction));
  const moved: WorldEvent = { type: "heroMoved", faction, hero: hero.id, path: walked, moves, revealed };
  return { world, events: walked.length > 1 ? [moved, ...found] : found };
}

/** The battle for a hex, null if nobody defends it. */
function attack(rules: Rules, world: WorldState, hero: Hero, hex: Hex): Walk | null {
  const { id, faction } = hero;
  if (!isHostile(world, hex, faction)) return null;
  const [guard, host, city] = [guardOn(world, hex), heroOn(world, hex), cityOn(world, hex)];
  const citizens = city && !guard ? militiaOf(rules, city, host ? host.squads.length + 1 : 0) : [];
  const units = guard ? reinforcementsOf(rules, guard, hero) : citizens;
  const against = (guard ?? host ?? city)?.faction ?? "";
  if (!guard && !host && units.length === 0) return null;
  const militia = units.map((unit, index) => ({
    id: `s${world.nextId + index}`,
    unit,
    health: unitDef(rules, unit).health,
    experience: 0,
  }));
  return {
    world: { ...world, nextId: world.nextId + militia.length, clash: { hero: id, hex, militia } },
    events: [{ type: "battleStarted", faction, hero: id, against, hex }],
  };
}

/** The hero arrives on a hex, takes what is there and looks around. */
export function enter(rules: Rules, before: WorldState, hero: Hero, hex: Hex, moves: number): Walk {
  const { id, faction } = hero;
  const world = changeHero(before, id, { hex, moves });
  const city = cityOn(world, hex);
  if (city && city.faction !== faction) {
    return {
      world: explore(rules, takeCity(world, city, faction), faction),
      events: [{ type: "cityTaken", faction, from: city.faction, hex }],
    };
  }
  const outpost = outpostOn(world, hex);
  const kept = outpost?.owner && treatyOf(world, faction, outpost.owner);
  if (!outpost || outpost.owner === faction || kept)
    return { world: explore(rules, world, faction), events: [] };
  return {
    world: explore(rules, takeOutpost(world, hex, faction), faction),
    events: [{ type: "outpostTaken", faction, outpost: outpost.outpost, hex }],
  };
}

function takeOutpost(world: WorldState, hex: Hex, owner: FactionId): WorldState {
  const before = outpostOn(world, hex)?.owner;
  const outposts = world.outposts.map((one) => (sameHex(one.hex, hex) ? { ...one, owner } : one));
  // Whoever has lost it knows who has it now, even if nobody else of theirs is near
  return before ? remember({ ...world, outposts }, before, new Set([hexKey(hex)])) : { ...world, outposts };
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
    if (heroOn(world, to)?.faction === hero.faction) return "occupied";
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
