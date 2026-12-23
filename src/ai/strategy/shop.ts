// What the AI buys from the dealers: only what is missing for a thing it wants today and can pay for as a whole. Money
// that lies around wins no game.
import { type Rules, unitDef } from "../../core/rules.ts";
import { buildRefusal, guestOf, offersOf, plansFor } from "../../core/world/city.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import { balanceOf, change, purseOf } from "../../core/world/economy.ts";
import { evolveCost, evolveRefusal } from "../../core/world/learning.ts";
import type { Hero, WorldState } from "../../core/world/state.ts";
import { dealOf, tradeRefusal } from "../../core/world/trade.ts";
import { bestBuilding, squadToReplace } from "./cities.ts";

type Amounts = Readonly<Record<string, number>>;
type Trade = Extract<WorldCommand, { readonly type: "trade" }>;

/** Water for so many days, if there is less than that and more is used up than comes in. */
const DAYS = 3;

export function shop(rules: Rules, world: WorldState): Trade | null {
  const own = world.heroes.filter(({ faction }) => faction === world.turn);
  return (
    forSupplies(rules, world) ??
    first(own, (hero) => forSquads(rules, world, hero)) ??
    forBuilding(rules, world) ??
    first(own, (hero) => forHiring(rules, world, hero))
  );
}

function first<T>(list: readonly T[], find: (one: T) => Trade | null): Trade | null {
  for (const one of list) {
    const found = find(one);
    if (found) return found;
  }
  return null;
}

/** The first purchase on the way to this price, null: nothing is missing, or it is too dear as a whole. */
function towards(rules: Rules, world: WorldState, cost: Amounts): Trade | null {
  const { turn } = world;
  const purse = purseOf(world, turn);
  const missing = rules.resources.flatMap(({ id, role }): Trade[] => {
    const amount = (cost[id] ?? 0) - (purse[id] ?? 0);
    return role !== "money" && amount > 0 ? [{ type: "trade", resource: id, amount }] : [];
  });
  const [next] = missing;
  const after = missing.reduce(
    (now, { resource, amount }) => change(now, turn, dealOf(rules, now, turn, resource, amount)),
    world,
  );
  const rest = purseOf(after, turn);
  const enough = Object.entries(cost).every(([id, amount]) => (rest[id] ?? 0) >= amount);
  return next && enough && !tradeRefusal(rules, world, next.resource, next.amount) ? next : null;
}

function forSupplies(rules: Rules, world: WorldState): Trade | null {
  const balance = balanceOf(rules, world, world.turn);
  for (const { id, role } of rules.resources) {
    const daily = balance[id] ?? 0;
    if (role !== "upkeep" || daily >= 0) continue;
    const trade = towards(rules, world, { [id]: (0 - daily) * DAYS });
    if (trade) return trade;
  }
  return null;
}

/** For those who have learned enough to become something better. */
function forSquads(rules: Rules, world: WorldState, hero: Hero): Trade | null {
  return first(hero.squads, (squad) =>
    first(unitDef(rules, squad.unit).evolves?.to ?? [], (unit) =>
      evolveRefusal(rules, world, hero, squad, unit) === "tooPoor"
        ? towards(rules, world, evolveCost(rules, squad.unit, unit))
        : null,
    ),
  );
}

function forBuilding(rules: Rules, world: WorldState): Trade | null {
  const wanted = world.cities
    .filter(({ faction }) => faction === world.turn)
    .flatMap((city) =>
      plansFor(rules, city).flatMap(({ id, cost }) => {
        const trade = buildRefusal(rules, world, city, id) === "tooPoor" ? towards(rules, world, cost) : null;
        return trade ? [{ trade, build: { type: "build", city: city.hex, building: id } as const }] : [];
      }),
    );
  const best = bestBuilding(
    rules,
    world,
    wanted.map(({ build }) => build),
  );
  return wanted.find(({ build }) => build === best)?.trade ?? null;
}

/** For somebody better than those who are there: whom, `squadToReplace` finds out once they can be paid. */
function forHiring(rules: Rules, world: WorldState, hero: Hero): Trade | null {
  const city = world.cities.find((one) => guestOf(world, one)?.id === hero.id);
  if (!city || squadToReplace(rules, world, city, hero)) return null;
  return first(offersOf(rules, city), (unit) => {
    const { cost = {} } = unitDef(rules, unit);
    const trade = towards(rules, world, cost);
    if (!trade) return null;
    const deal = dealOf(rules, world, world.turn, trade.resource, trade.amount);
    return squadToReplace(rules, change(world, world.turn, deal), city, hero) ? trade : null;
  });
}
