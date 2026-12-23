// How strong an army is, without playing a battle (ARCHITECTURE §6). Integers only.
import { type Rules, unitDef } from "../../core/rules.ts";
import type { Hero } from "../../core/world/state.ts";

type Fighter = { readonly unit: string; readonly health: number };

/** Percent more for each point of armour: about what it takes off a blow. */
const ARMOUR = 10;

/**
 * Damage and health of all together, multiplied: twice as many squads are four times as mighty, because they strike
 * together and last twice as long.
 */
export function mightOf(rules: Rules, army: readonly Fighter[]): number {
  let [strikes, health] = [0, 0];
  for (const { unit, health: left } of army) {
    const { attack, armour, abilities = [] } = unitDef(rules, unit);
    const blasts = abilities.flatMap((ability) => (ability.use === "blast" ? ability.attack : []));
    strikes += Math.max(attack, ...blasts);
    health += Math.floor((left * (100 + armour * ARMOUR)) / 100);
  }
  return strikes * health;
}

export const armyOf = (hero: Hero): Fighter[] => [hero, ...hero.squads];

/** How much mightier the first is, in percent: 100 = equal. */
export const oddsOf = (own: number, foe: number): number => Math.floor((own * 100) / Math.max(1, foe));
