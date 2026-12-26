// How good a battle looks for one side: health, threat, position (ARCHITECTURE §6). Integers only.
import { isCaptain } from "../../core/battle/captain.ts";
import { balanceOf, type Circle, circlesOf, leaderOf } from "../../core/battle/goal.ts";
import { turningAt } from "../../core/battle/rhythm.ts";
import { growingAt } from "../../core/battle/spreading.ts";
import {
  type BattleState,
  heightAt,
  isStanding,
  otherSide,
  type Side,
  type Squad,
} from "../../core/battle/state.ts";
import { strikesAt } from "../../core/battle/strikes.ts";
import { gustAt, gustHarm, holdsOut } from "../../core/battle/wind.ts";
import { distance, type Hex, type HexKey, hexKey } from "../../core/hex.ts";
import { type Rules, terrainDef } from "../../core/rules.ts";
import type { Distances } from "./distances.ts";

/** More than everything else together. */
const VICTORY = 1_000_000;
/** One point of health. The unit in which all others are measured. */
const HEALTH = 10;
/** A shield may never be needed. Counts 1 less every third round, or two sides could hide behind theirs forever. */
const SHIELD = 7;
const SHIELD_ROUNDS = 3;
/** For a squad that still stands, whatever its health: it can act and it blocks. */
const PRESENCE = 60;
/** The same, for each point of its attack. */
const PRESENCE_ATTACK = 6;
/** One point of spell power. Keeps heroes from casting for a trifle. */
const POWER = 12;
/** One point of damage a squad could do with its next turn. Less than damage done: the target may be gone. */
const THREAT = 4;
/** Could rout its target. */
const THREAT_ROUT = 30;
/** One turn of reloading. Only decides between equals: nobody uses up an ability for nothing. */
const RELOAD = 1;
const HEIGHT = 3;
/** Percent of cover for one point. */
const COVER = 6;
/** One point of harm of a trap that an enemy is close to. Less than a blow: they can go around it. */
const TRAP = 3;
const TRAP_NEAR = 4;
/** Each piece out of a chest. Nobody dies for it, but it is worth more than a scratch. */
const LOOT = 25;
/** One movement point between a squad and the nearest enemy, for each round so far. */
const APPROACH = 2;
/** Each point for the circle is worth so much more than the one before: the last one wins. */
const POINT = 500;
/** Percent of the harm that is about to come at the end of the round, for whoever can still get away from it. */
const ESCAPES = 40;
/** One point of health or shield of a captain, on top of what it is worth anyway. */
const CAPTAIN = 15;
/** Could rout a captain with its next turn. */
const THREAT_CAPTAIN = 400;
/** To have more squads in it now. Less than a point: the round is not over yet. */
const HOLDS = 300;
/** One circle of several. */
const CIRCLE = 80;

/**
 * Not the exact opposite for the other side: only the own way to the enemy counts. If both did, going there would
 * help the enemy as much, and nobody would ever start.
 */
export function rate(rules: Rules, distances: Distances, battle: BattleState, side: Side): number {
  if (battle.winner) return battle.winner === side ? VICTORY - battle.round : battle.round - VICTORY;
  const standing = battle.squads.filter(isStanding);
  const circles = circlesOf(battle);
  const wanted = wantedBy(battle, circles, side);
  let rating = battle.goal ? chances(battle, circles, side) : 0;
  rating += LOOT * (piecesOf(battle.spoils[side]) - piecesOf(battle.spoils[otherSide(side)]));
  const harms = new Map(
    strikesAt(battle, battle.round).map((hex) => [hexKey(hex), battle.strikes?.harm ?? 0]),
  );
  const changing = [...turningAt(rules, battle, battle.round), ...growingAt(rules, battle, battle.round)];
  for (const { hex, harm } of changing) harms.set(hexKey(hex), harm + (harms.get(hexKey(hex)) ?? 0));
  const gust = gustAt(battle, battle.round);
  for (const squad of standing) {
    const { threat, way: toEnemy } = outlook(distances, battle, standing, squad);
    const way = battle.goal && squad.side === side ? toCircle(wanted, squad) : toEnemy;
    const value =
      worth(rules, distances, battle, squad) +
      threat -
      announced(squad, (harms.get(hexKey(squad.hex)) ?? 0) + blownBy(gust, squad)) +
      (isCaptain(battle, squad) ? CAPTAIN * (squad.health + squad.shield) : 0);
    // Patience ends: otherwise two careful sides could wait for each other forever
    if (squad.side === side) rating += value - way * APPROACH * battle.round;
    else rating -= value;
  }
  function blownBy(to: number | null, squad: Squad): number {
    return to === null || holdsOut(rules, squad) ? 0 : gustHarm(rules, battle, squad.hex, to);
  }
  // Or nobody would dare to rout the last one here, because others come then
  for (const squad of battle.reserves?.squads ?? [])
    rating += (squad.side === side ? 1 : -1) * worth(rules, distances, battle, squad);
  for (const [key, trap] of Object.entries(battle.traps)) {
    const hex = battle.board[key as HexKey]?.hex;
    const near = ({ side: of, hex: at }: Squad) => of !== trap.side && hex && distance(at, hex) <= TRAP_NEAR;
    if (standing.some(near)) rating += (trap.side === side ? TRAP : -TRAP) * trap.harm;
  }
  return rating;
}

/** What the end of the round would take. As if it were lost already for whoever has had their turn. */
function announced({ health, shield, acted }: Squad, coming: number): number {
  const harm = Math.min(coming, health + shield);
  if (harm === 0) return 0;
  const loss = harm * HEALTH + (harm >= health + shield ? PRESENCE : 0);
  return acted ? loss : Math.floor((loss * ESCAPES) / 100);
}

const piecesOf = (loot: BattleState["spoils"][Side]): number =>
  Object.values(loot).reduce((sum, amount) => sum + amount, 0);

/** What the points so far are worth, and that somebody is about to get the next one. */
function chances(battle: BattleState, circles: readonly Circle[], side: Side): number {
  const other = otherSide(side);
  const worthOf = (points: number) => (POINT * points * (points + 1)) / 2;
  const { [side]: own = 0, [other]: theirs = 0 } = battle.goal?.points ?? {};
  const more = balanceOf(circles);
  const holder = leaderOf(more);
  const holds = (points: number) => HOLDS * (points + 1);
  return (
    worthOf(own) -
    worthOf(theirs) +
    (holder === side ? holds(own) : holder === other ? -holds(theirs) : 0) +
    // With several circles each of them is a step towards the point
    (circles.length > 1 ? CIRCLE * (side === "attacker" ? more : -more) : 0)
  );
}

type Wanted = { readonly fields: readonly Hex[]; readonly wanted: boolean };

const known = new WeakMap<ReadonlySet<HexKey>, readonly Hex[]>();
function fieldsOf({ board }: BattleState, hexes: ReadonlySet<HexKey>): readonly Hex[] {
  const fields = known.get(hexes) ?? [...hexes].flatMap((key) => board[key]?.hex ?? []);
  known.set(hexes, fields);
  return fields;
}

/** Whoever holds a circle already need not send anybody else there. */
function wantedBy(battle: BattleState, circles: readonly Circle[], side: Side): readonly Wanted[] {
  const sign = side === "attacker" ? 1 : -1;
  return circles.map(({ hexes, lead }) => ({
    fields: fieldsOf(battle, hexes),
    wanted: lead * sign <= 0,
  }));
}

function toCircle(circles: readonly Wanted[], { hex }: Squad): number {
  let [nearest, any] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  for (const { fields, wanted } of circles) {
    let way = Number.POSITIVE_INFINITY;
    for (const field of fields) way = Math.min(way, distance(field, hex));
    any = Math.min(any, way);
    // Whoever is in one helps to hold it
    if (wanted || way === 0) nearest = Math.min(nearest, way);
  }
  return Number.isFinite(nearest) ? nearest : any;
}

function worth(rules: Rules, distances: Distances, battle: BattleState, squad: Squad): number {
  const { attack } = distances.profile(squad.unit);
  const field = battle.board[hexKey(squad.hex)];
  const cover = field ? (terrainDef(rules, field.terrain).cover ?? 0) : 0;
  const poison = squad.poison ? squad.poison.damage * squad.poison.turns : 0;
  return (
    HEALTH * (squad.health - Math.min(squad.health, poison)) +
    Math.max(1, SHIELD - Math.floor(battle.round / SHIELD_ROUNDS)) * squad.shield +
    PRESENCE +
    PRESENCE_ATTACK * attack +
    POWER * squad.power -
    RELOAD * squad.reload.reduce((sum, turns) => sum + turns, 0) +
    HEIGHT * heightAt(battle, squad.hex) +
    Math.floor(cover / COVER)
  );
}

/** What the squad could do with its next turn, and how far it is from the nearest enemy it could hit. */
function outlook(
  distances: Distances,
  battle: BattleState,
  standing: readonly Squad[],
  squad: Squad,
): { threat: number; way: number } {
  const { attack, speed } = distances.profile(squad.unit);
  const wayTo = distances.on(battle, squad.side)(squad.unit);
  const from = distances.numberOf(squad.hex);
  let threat = 0;
  let way = Number.MAX_SAFE_INTEGER;
  for (const target of standing) {
    if (target.side === squad.side) continue;
    const cost = wayTo(from, distances.numberOf(target.hex));
    way = Math.min(way, cost);
    if (cost > speed) continue;
    const left = target.health + target.shield;
    const damage = Math.max(1, attack - distances.profile(target.unit).armour);
    const rout = isCaptain(battle, target) ? THREAT_CAPTAIN : THREAT_ROUT;
    threat = Math.max(threat, THREAT * Math.min(damage, left) + (damage >= left ? rout : 0));
  }
  return { threat, way };
}
