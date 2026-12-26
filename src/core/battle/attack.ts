// Attack, damage and counterattack (GAME_DESIGN §6). `damageOf` is the formula, luck comes on top (luck.ts).
import type { BattleEvent } from "../commands.ts";
import { distance, type Hex, hexKey, line } from "../hex.ts";
import { obstacleDef, type Rules, terrainDef, unitDef } from "../rules.ts";
import { hurt, routed } from "./effects.ts";
import { type Luck, withLuck } from "./luck.ts";
import { sightNow } from "./mist.ts";
import { type BattleState, changeSquad, findSquad, heightAt, isStanding, type Squad } from "./state.ts";

/** Percent. */
const WOUNDED = -25;
const FLANKING = 25;
export const HIGH_GROUND = 15;
/** Hexes further from above, for whoever does not need to stand beside the target anyway. */
export const HIGH_RANGE = 1;
const DEFENDING = -25;

/** How far an attack of the unit goes from one height to another. */
export const rangeFrom = (range: number, from: number, to: number): number =>
  range > 1 && from > to ? range + HIGH_RANGE : range;

/** Whether an attack from where the squad stands goes as far as `hex`. */
export function shootsTo(rules: Rules, battle: BattleState, squad: Squad, hex: Hex): boolean {
  const range = rangeFrom(
    unitDef(rules, squad.unit).range,
    heightAt(battle, squad.hex),
    heightAt(battle, hex),
  );
  return distance(squad.hex, hex) <= Math.min(range, sightNow(battle));
}

export const canReach = (rules: Rules, battle: BattleState, squad: Squad, target: Squad): boolean =>
  shootsTo(rules, battle, squad, target.hex);

export function attackTargets(rules: Rules, battle: BattleState, squad: Squad): Squad[] {
  return battle.squads.filter(
    (other) => other.side !== squad.side && isStanding(other) && canReach(rules, battle, squad, other),
  );
}

export function damageOf(rules: Rules, battle: BattleState, squad: Squad, target: Squad): number {
  const { attack } = unitDef(rules, squad.unit);
  let position = 0;
  if (isFlanking(battle, squad, target)) position += FLANKING;
  if (distance(squad.hex, target.hex) > 1)
    position -= coverOf(rules, battle, target) + shelterOf(rules, battle, squad, target);
  return damageWith(rules, battle, squad, target, attack, position);
}

/** Comes from above, also on a neighbour: cover always counts, flanking never. */
export function blastDamageOf(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  target: Squad,
  attack: number,
): number {
  return damageWith(rules, battle, squad, target, attack, -coverOf(rules, battle, target));
}

/** From something that went off by itself: neither who set it off nor where they stand matters. */
export function burstDamageOf(rules: Rules, battle: BattleState, target: Squad, attack: number): number {
  const base = Math.max(1, attack - unitDef(rules, target.unit).armour);
  const modifiers = (target.defending ? DEFENDING : 0) - coverOf(rules, battle, target);
  return Math.max(1, Math.floor((base * (100 + modifiers)) / 100));
}

/** Modifiers are percentages and are added together, then rounded down once. */
function damageWith(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  target: Squad,
  attack: number,
  position: number,
): number {
  const base = Math.max(1, attack - unitDef(rules, target.unit).armour);
  let modifiers = position;
  const { health, fury } = unitDef(rules, squad.unit);
  if (squad.health * 2 < health) modifiers += fury ?? WOUNDED;
  if (heightAt(battle, squad.hex) > heightAt(battle, target.hex)) modifiers += HIGH_GROUND;
  if (target.defending) modifiers += DEFENDING;
  return Math.max(1, Math.floor((base * (100 + modifiers)) / 100));
}

/** Another own squad also stands next to the target, but not next to the attacker. */
function isFlanking(battle: BattleState, squad: Squad, target: Squad): boolean {
  if (distance(squad.hex, target.hex) > 1) return false;
  return battle.squads.some(
    (other) =>
      other.side === squad.side &&
      isStanding(other) &&
      distance(other.hex, target.hex) === 1 &&
      distance(other.hex, squad.hex) > 1,
  );
}

function coverOf(rules: Rules, battle: BattleState, squad: Squad): number {
  const field = battle.board[hexKey(squad.hex)];
  return field ? (terrainDef(rules, field.terrain).cover ?? 0) : 0;
}

/** What stands right in front of the target, on the line to the attacker. Only for attacks at a distance. */
function shelterOf(rules: Rules, battle: BattleState, squad: Squad, target: Squad): number {
  const front = line(target.hex, squad.hex)[1];
  const obstacle = front && battle.obstacles[hexKey(front)];
  return obstacle ? (obstacleDef(rules, obstacle).shelter ?? 0) : 0;
}

/** The strike and, if the target stands next to the attacker and still can, its answer. */
export function strike(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  target: Squad,
  luck: Luck,
): { battle: BattleState; events: BattleEvent[] } {
  const first = hit(rules, battle, squad, target, luck, false);
  const struck = findSquad(first.battle, target.id) ?? target;
  if (!isStanding(struck) || target.countered || distance(squad.hex, target.hex) > 1) return first;

  const answer = hit(rules, first.battle, struck, squad, luck, true);
  return {
    battle: changeSquad(answer.battle, target.id, { countered: true }),
    events: [...first.events, ...answer.events],
  };
}

function hit(rules: Rules, battle: BattleState, squad: Squad, target: Squad, luck: Luck, counter: boolean) {
  const damage = withLuck(battle, damageOf(rules, battle, squad, target), luck, counter);
  const { battle: after, loss } = hurt(battle, target.id, damage);
  const events: BattleEvent[] = [
    { type: "squadHit", squad: squad.id, target: target.id, ...loss, counter },
    ...routed(loss.health, target.id),
  ];
  return { battle: after, events };
}
