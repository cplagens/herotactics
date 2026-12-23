// Neutral garrisons that keep up with whoever attacks them (GAME_DESIGN §4.2): a fight worth its name on every day of
// the game, against an army about as strong as one's own.
import { type Rules, unitDef } from "../rules.ts";
import { DEFENDERS } from "./city.ts";
import { armyOf, type Fighter, mightOf } from "./might.ts";
import type { Guard, Hero } from "./state.ts";

/**
 * Units that join these guards for a battle against `hero`, until they have `match` percent of the might of that army
 * or the battlefield is full. Fixed by what everyone can see, so the interface shows them before the attack.
 */
export function reinforcementsOf(rules: Rules, { match, squads }: Guard, hero: Hero): string[] {
  const goal = Math.floor((mightOf(rules, armyOf(hero)) * match) / 100);
  const joined: string[] = [];
  const army: Fighter[] = [...squads];
  while (squads.length > 0 && army.length < DEFENDERS && mightOf(rules, army) < goal) {
    // The weakest first, or a single one more could tip the scales
    const { unit } = squads[squads.length - 1 - (joined.length % squads.length)] ?? { unit: "" };
    joined.push(unit);
    army.push({ unit, health: unitDef(rules, unit).health });
  }
  return joined;
}

/** Everyone who would fight there against `hero`. */
export const garrisonOf = (rules: Rules, guard: Guard, hero: Hero): Fighter[] => [
  ...guard.squads,
  ...reinforcementsOf(rules, guard, hero).map((unit) => ({ unit, health: unitDef(rules, unit).health })),
];
