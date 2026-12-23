// Attack, damage and counterattack (GAME_DESIGN §6). `damageOf` is the formula, luck comes on top (luck.ts).
import type { BattleEvent } from "../commands.ts";
import { distance, hexKey } from "../hex.ts";
import { type Rules, terrainDef, unitDef } from "../rules.ts";
import { hurt, routed } from "./effects.ts";
import { type Luck, withLuck } from "./luck.ts";
import { type BattleState, changeSquad, findSquad, heightAt, isStanding, type Squad } from "./state.ts";

/** Percent. */
const WOUNDED = -25;
const FLANKING = 25;
const HIGH_GROUND = 15;
const DEFENDING = -25;

export function canReach(rules: Rules, squad: Squad, target: Squad): boolean {
  return distance(squad.hex, target.hex) <= unitDef(rules, squad.unit).range;
}

export function attackTargets(rules: Rules, battle: BattleState, squad: Squad): Squad[] {
  return battle.squads.filter(
    (other) => other.side !== squad.side && isStanding(other) && canReach(rules, squad, other),
  );
}

export function damageOf(rules: Rules, battle: BattleState, squad: Squad, target: Squad): number {
  const { attack } = unitDef(rules, squad.unit);
  let position = 0;
  if (isFlanking(battle, squad, target)) position += FLANKING;
  if (distance(squad.hex, target.hex) > 1) position -= coverOf(rules, battle, target);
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
  if (squad.health * 2 < unitDef(rules, squad.unit).health) modifiers += WOUNDED;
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
