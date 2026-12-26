// What a squad could do in its next turn if nobody else moved: the question before every move of one's own.
import type { AbilityDef } from "../../story/types.ts";
import { distance, type Hex } from "../hex.ts";
import { heroDef, type Rules, spellDef, unitDef } from "../rules.ts";
import { rangeFrom } from "./attack.ts";
import { farEnd } from "./gate.ts";
import { moveTargets } from "./move.ts";
import { type BattleState, heightAt, type Squad } from "./state.ts";

export type Reach = {
  /** Where it can go, without the hex it stands on. */
  readonly moves: readonly Hex[];
  /** Where it can hurt someone, after a move or without one. */
  readonly strikes: readonly Hex[];
};

export function reachOf(rules: Rules, battle: BattleState, squad: Squad): Reach {
  const active = battle.active === squad.id;
  const moves = active && battle.moved ? [] : moveTargets(rules, battle, squad);
  // The start of its next turn takes one off the time to reload
  const pause = active ? 0 : 1;
  const { range, abilities = [] } = unitDef(rules, squad.unit);
  const ready = abilities.filter((_, index) => (squad.reload[index] ?? 0) <= pause);
  const spells = (heroDef(rules, squad.unit)?.spells ?? [])
    .map((id) => spellDef(rules, id))
    .filter(({ cost }) => cost <= squad.power);
  const far = furthest(range, [...ready, ...spells]);
  const stands = [squad.hex, ...moves.map((hex) => farEnd(rules, battle, hex) ?? hex)];
  const strikes = Object.values(battle.board)
    .map(({ hex }) => hex)
    .filter((hex) =>
      stands.some((stand) => {
        const steps = distance(stand, hex);
        const shot = rangeFrom(range, heightAt(battle, stand), heightAt(battle, hex));
        return steps > 0 && steps <= Math.max(far, shot);
      }),
    );
  return { moves, strikes };
}

/** How far away a unit can hurt someone without moving, by attack or ability. 1 = only neighbours. */
export function strikeRange(rules: Rules, unit: string): number {
  const { range, abilities = [] } = unitDef(rules, unit);
  return furthest(range, abilities);
}

/** The most a unit can hit with, by attack or ability, before armour, cover and height. */
export function strikePower(rules: Rules, unit: string): number {
  const { attack, abilities = [] } = unitDef(rules, unit);
  return Math.max(attack, ...abilities.map((ability) => (ability.use === "blast" ? ability.attack : 0)));
}

function furthest(range: number, effects: readonly AbilityDef[]): number {
  return Math.max(range, ...effects.map((effect) => hurtsUpTo(effect, range)));
}

/** 0 for whatever does no damage of its own. */
function hurtsUpTo(effect: AbilityDef, ownRange: number): number {
  const range = effect.range ?? ownRange;
  if (effect.use === "blast") return range + effect.radius;
  return effect.use === "poison" ? range : 0;
}
