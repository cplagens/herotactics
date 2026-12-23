// When the AI takes another hero into service.
import { heroDefOf, type Rules } from "../../core/rules.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import { balanceOf, purseOf } from "../../core/world/economy.ts";
import type { WorldState } from "../../core/world/state.ts";

type Hire = Extract<WorldCommand, { readonly type: "hireHero" }>;

/** Those who are there come first: another hero without squads is no help to anybody. */
const ARMY = 5;
/** Days for which the stores have to feed a small army more than there is now, and what it eats in a day. */
const STORES = 8;
const HUNGRY = 4;
/** So many times their price has to be there, or there would be nothing left for squads. */
const SPARE = 2;

/** The best hero for the money, null if it is too early for another one. */
export function bestHire(rules: Rules, world: WorldState, hires: readonly Hire[]): Hire | null {
  const own = world.heroes.filter(({ faction }) => faction === world.turn);
  if (hires.length === 0 || own.some(({ squads }) => squads.length < ARMY)) return null;
  const purse = purseOf(world, world.turn);
  const balance = balanceOf(rules, world, world.turn);
  const fed = rules.resources.every(
    ({ id, role }) => role !== "upkeep" || (purse[id] ?? 0) + ((balance[id] ?? 0) - HUNGRY) * STORES >= 0,
  );
  if (!fed) return null;
  const paid = hires.filter(({ hero }) =>
    Object.entries(heroDefOf(rules, hero).cost ?? {}).every(
      ([id, amount]) => (purse[id] ?? 0) >= amount * (isMoney(rules, id) ? SPARE : 1),
    ),
  );
  return paid[0] ?? null;
}

const isMoney = (rules: Rules, resource: string): boolean =>
  rules.resources.some(({ id, role }) => id === resource && role === "money");
