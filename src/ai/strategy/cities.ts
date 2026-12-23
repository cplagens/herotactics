// What the AI builds and whom it hires.
import { findBuilding, type Rules, unitDef } from "../../core/rules.ts";
import { MAX_SQUADS, offersOf, plansFor } from "../../core/world/city.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import { balanceOf, canPay, purseOf } from "../../core/world/economy.ts";
import { type City, cityOn, type Hero, type WorldState } from "../../core/world/state.ts";
import { mixedMightOf } from "./might.ts";
import { HORIZON, worthOf } from "./worth.ts";

type BuildingDef = Rules["buildings"][number];
type Build = Extract<WorldCommand, { readonly type: "build" }>;
type Recruit = Extract<WorldCommand, { readonly type: "recruit" }>;

/** A unit nobody could hire before. Its price says how good it is. */
const NEW_UNIT = 1;
const HEAL = 3;
const MARCH = 60;
const SIGHT = 12;
/** Income of what the squads use up counts this many times as much once it runs short. */
const SHORT = 3;
/** Below this daily surplus it does. */
const ENOUGH = 2;
/** For so many days the stores have to last. */
const STORES = 8;
/** Percent of the might of now that a new squad has to bring, or an old one stays. */
const CLEARLY = 108;

/** The best of these buildings for its price, null if there is none. */
export function bestBuilding(rules: Rules, world: WorldState, builds: readonly Build[]): Build | null {
  let best: Build | null = null;
  let highest = 0;
  for (const build of builds) {
    const city = cityOn(world, build.city);
    if (!city) continue;
    const plan = findBuilding(rules, build.building);
    const benefit =
      benefitOf(rules, world, city, plan) + Math.floor(laterBenefit(rules, world, city, plan) / 2);
    const rating = Math.floor((benefit * 100) / Math.max(1, worthOf(rules, plan.cost)));
    if (rating > highest) [best, highest] = [build, rating];
  }
  return best;
}

function benefitOf(rules: Rules, world: WorldState, city: City, plan: BuildingDef): number {
  const { income = {}, recruits = [], heal = 0, march = 0, sight = 0 } = plan;
  const offered = offersOf(rules, city);
  const units = recruits.filter((unit) => !offered.includes(unit));
  const balance = balanceOf(rules, world, city.faction);
  const short = rules.resources.some(
    ({ id, role }) => role === "upkeep" && (income[id] ?? 0) > 0 && (balance[id] ?? 0) < ENOUGH,
  );
  return (
    worthOf(rules, income) * HORIZON * (short ? SHORT : 1) +
    units.reduce((sum, unit) => sum + worthOf(rules, unitDef(rules, unit).cost ?? {}), 0) * NEW_UNIT +
    HEAL * heal +
    MARCH * march +
    SIGHT * sight
  );
}

/** What it makes possible. */
function laterBenefit(rules: Rules, world: WorldState, city: City, { id }: BuildingDef): number {
  const plans = plansFor(rules, city);
  const worth = (plan: BuildingDef) => benefitOf(rules, world, city, plan);
  const next = plans.filter(({ needs }) => needs === id).reduce((sum, plan) => sum + worth(plan), 0);
  // Of what grows out of it only one can be had
  return next + Math.max(0, ...plans.filter((plan) => plan.extends === id).map(worth));
}

/** Whoever makes the army strongest and can be fed, null if there is nobody. */
export function bestRecruit(
  rules: Rules,
  world: WorldState,
  hero: Hero,
  recruits: readonly Recruit[],
): Recruit | null {
  const army = [hero, ...hero.squads];
  let best: Recruit | null = null;
  let highest = 0;
  for (const recruit of recruits) {
    if (!canFeed(rules, world, hero.faction, recruit.unit)) continue;
    const { unit } = recruit;
    const might = mixedMightOf(rules, [...army, { unit, health: unitDef(rules, unit).health }]);
    if (might > highest) [best, highest] = [recruit, might];
  }
  return best;
}

/**
 * A squad that a hero with a full army in this city should send away, because somebody clearly better can be hired
 * today. Null if nobody is.
 */
export function squadToReplace(rules: Rules, world: WorldState, city: City, hero: Hero): string | null {
  if (city.recruited || hero.squads.length < MAX_SQUADS) return null;
  // Wounds heal: they count as if everyone were well
  const well = hero.squads.map(({ id, unit }) => ({ id, unit, health: unitDef(rules, unit).health }));
  const now = mixedMightOf(rules, [hero, ...well]);
  const purse = purseOf(world, hero.faction);
  let weakest: string | null = null;
  let highest = Math.floor((now * CLEARLY) / 100);
  for (const unit of offersOf(rules, city)) {
    const { cost = {}, health } = unitDef(rules, unit);
    if (!canPay(purse, cost) || !canFeed(rules, world, hero.faction, unit)) continue;
    for (const { id } of well) {
      const kept = well.filter((squad) => squad.id !== id);
      const might = mixedMightOf(rules, [hero, ...kept, { unit, health }]);
      if (might > highest) [weakest, highest] = [id, might];
    }
  }
  return weakest;
}

export function canFeed(rules: Rules, world: WorldState, faction: string, unit: string): boolean {
  const balance = balanceOf(rules, world, faction);
  const purse = purseOf(world, faction);
  return Object.entries(unitDef(rules, unit).upkeep ?? {}).every(
    ([resource, amount]) => (purse[resource] ?? 0) + ((balance[resource] ?? 0) - amount) * STORES >= 0,
  );
}
