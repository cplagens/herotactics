// Attack, damage and counterattack (GAME_DESIGN §6). No chance involved: the preview is the result.
import type { GameEvent } from "../commands.ts";
import { distance } from "../hex.ts";
import { type Rules, unitDef } from "../rules.ts";
import { type BattleState, changeSquad, isStanding, type Squad } from "./state.ts";

/** Percent. */
const WOUNDED = -25;

export function canReach(rules: Rules, squad: Squad, target: Squad): boolean {
  return distance(squad.hex, target.hex) <= unitDef(rules, squad.unit).range;
}

export function attackTargets(rules: Rules, battle: BattleState, squad: Squad): Squad[] {
  return battle.squads.filter(
    (other) => other.side !== squad.side && isStanding(other) && canReach(rules, squad, other),
  );
}

/** Modifiers are percentages and are added together, then rounded down once. */
export function damageOf(rules: Rules, squad: Squad, target: Squad): number {
  const unit = unitDef(rules, squad.unit);
  const base = Math.max(1, unit.attack - unitDef(rules, target.unit).armour);
  const modifiers = squad.health * 2 < unit.health ? WOUNDED : 0;
  return Math.max(1, Math.floor((base * (100 + modifiers)) / 100));
}

/** The strike and, if the target stands next to the attacker and still can, its answer. */
export function strike(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  target: Squad,
): { battle: BattleState; events: GameEvent[] } {
  const first = hit(rules, battle, squad, target, false);
  const struck = { ...target, health: first.health };
  if (!isStanding(struck) || target.countered || distance(squad.hex, target.hex) > 1) return first;

  const answer = hit(rules, first.battle, struck, squad, true);
  return {
    battle: changeSquad(answer.battle, target.id, { countered: true }),
    events: [...first.events, ...answer.events],
  };
}

function hit(rules: Rules, battle: BattleState, squad: Squad, target: Squad, counter: boolean) {
  const damage = damageOf(rules, squad, target);
  const health = Math.max(0, target.health - damage);
  const events: GameEvent[] = [
    { type: "squadHit", squad: squad.id, target: target.id, damage, health, counter },
  ];
  if (health === 0) events.push({ type: "squadRouted", squad: target.id });
  return { battle: changeSquad(battle, target.id, { health }), events, health };
}
