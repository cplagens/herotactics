// How strong an army is, without playing a battle: for garrisons that keep up with whoever comes, and for the AI
// (ARCHITECTURE §6). Integers only.
import { type Rules, unitDef } from "../rules.ts";
import type { Hero } from "./state.ts";

export type Fighter = { readonly unit: string; readonly health: number };
type Ability = NonNullable<ReturnType<typeof unitDef>["abilities"]>[number];

/** Percent more for each point of armour: about what it takes off a blow. */
const ARMOUR = 10;

/** What a turn spent on it is worth, in damage done or undone. */
function turnOf(ability: Ability): number {
  if (ability.use === "blast") return ability.attack;
  if (ability.use === "heal") return ability.amount;
  return ability.use === "poison" ? ability.amount * ability.turns : 0;
}

/**
 * Damage and health of all together, multiplied: twice as many squads are four times as mighty, because they strike
 * together and last twice as long. `percentOf`: how much of a squad counts.
 */
export function mightOf(
  rules: Rules,
  army: readonly Fighter[],
  percentOf: (one: Fighter) => number = () => 100,
): number {
  let [strikes, health] = [0, 0];
  for (const one of army) {
    const { attack, armour, abilities = [] } = unitDef(rules, one.unit);
    const percent = percentOf(one);
    strikes += Math.max(attack, ...abilities.map(turnOf)) * percent;
    health += Math.floor((one.health * (100 + armour * ARMOUR) * percent) / 100);
  }
  return Math.floor((strikes * health) / 10000);
}

export const armyOf = (hero: Hero): Fighter[] => [hero, ...hero.squads];

/** How much mightier the first is, in percent: 100 = equal. */
export const oddsOf = (own: number, foe: number): number => Math.floor((own * 100) / Math.max(1, foe));
