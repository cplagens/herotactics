// Resources of a faction (GAME_DESIGN §4.4): what comes in, what the squads use up, and what happens if it runs out.
import type { Amounts } from "../../story/types.ts";
import { findBuilding, findSkill, type Rules, unitDef } from "../rules.ts";
import type { Difficulty, FactionId, GameState } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import type { WorldState } from "./state.ts";

/** Percent of its full health that a squad loses for each day without supplies. Nobody is routed by it. */
export const HUNGER = 25;

/** Percent of the usual income for an AI at each difficulty (GAME_DESIGN §7). A person always gets all of it. */
const SHARES: Readonly<Record<Difficulty, number>> = { easy: 80, normal: 100, hard: 100, hardest: 120 };

export const shareOf = ({ controllers, difficulty }: GameState, faction: FactionId): number =>
  controllers[faction] === "ai" ? SHARES[difficulty.world] : 100;

export function sumOf(...all: readonly Amounts[]): Amounts {
  const sum: Record<string, number> = {};
  for (const amounts of all) {
    for (const [resource, amount] of Object.entries(amounts)) sum[resource] = (sum[resource] ?? 0) + amount;
  }
  return sum;
}

export function moneyOf(rules: Rules): string {
  const money = rules.resources.find(({ role }) => role === "money");
  if (!money) throw new Error("The story has no money");
  return money.id;
}

export const minus = (amounts: Amounts): Amounts =>
  Object.fromEntries(Object.entries(amounts).map(([resource, amount]) => [resource, 0 - amount]));

export const purseOf = (world: WorldState, faction: FactionId): Amounts => world.purses[faction] ?? {};

export const canPay = (purse: Amounts, cost: Amounts): boolean =>
  Object.entries(cost).every(([resource, amount]) => (purse[resource] ?? 0) >= amount);

/** `amounts` below 0 are paid: check `canPay` before. */
export function change(world: WorldState, faction: FactionId, amounts: Amounts): WorldState {
  return { ...world, purses: { ...world.purses, [faction]: sumOf(purseOf(world, faction), amounts) } };
}

export function incomeOf(rules: Rules, world: WorldState, faction: FactionId): Amounts {
  const def = rules.factions.find(({ id }) => id === faction);
  const kinds = new Map(rules.outposts.map((outpost) => [outpost.id, outpost]));
  return sumOf(
    ...world.cities
      .filter((city) => city.faction === faction)
      .flatMap(({ buildings }) => [
        def?.income ?? {},
        ...buildings.map((id) => findBuilding(rules, id).income ?? {}),
      ]),
    ...world.outposts
      .filter(({ owner }) => owner === faction)
      .map(({ outpost }) => kinds.get(outpost)?.income ?? {}),
    ...world.heroes
      .filter((hero) => hero.faction === faction)
      .flatMap(({ skills }) => skills.map((id) => findSkill(rules, id).income ?? {})),
  );
}

/** For squads only: heroes look after themselves. */
export function upkeepOf(rules: Rules, world: WorldState, faction: FactionId): Amounts {
  return sumOf(
    ...world.heroes
      .filter((hero) => hero.faction === faction)
      .flatMap(({ squads }) => squads.map(({ unit }) => unitDef(rules, unit).upkeep ?? {})),
  );
}

/** What a day changes, for each resource of the story. */
export function balanceOf(rules: Rules, world: WorldState, faction: FactionId, share = 100): Amounts {
  const income = Object.entries(incomeOf(rules, world, faction));
  return sumOf(
    Object.fromEntries(rules.resources.map(({ id }) => [id, 0])),
    Object.fromEntries(income.map(([id, amount]) => [id, Math.floor((amount * share) / 100)])),
    minus(upkeepOf(rules, world, faction)),
  );
}

/** Income and upkeep of one day. What is missing makes the squads that need it suffer. */
export function supply(
  rules: Rules,
  before: WorldState,
  faction: FactionId,
  /** Percent of the usual income. */
  share: number,
): { readonly world: WorldState; readonly events: readonly WorldEvent[] } {
  const balance = balanceOf(rules, before, faction, share);
  let world = change(before, faction, balance);
  const events: WorldEvent[] = [{ type: "supplied", faction, balance }];
  for (const [resource, amount] of Object.entries(purseOf(world, faction))) {
    if (amount >= 0) continue;
    world = starve(rules, change(world, faction, { [resource]: 0 - amount }), faction, resource);
    events.push({ type: "supplyMissing", faction, resource });
  }
  return { world, events };
}

function starve(rules: Rules, world: WorldState, faction: FactionId, resource: string): WorldState {
  const heroes = world.heroes.map((hero) => {
    if (hero.faction !== faction) return hero;
    const squads = hero.squads.map((squad) => {
      const { upkeep = {}, health } = unitDef(rules, squad.unit);
      if (!upkeep[resource]) return squad;
      return { ...squad, health: Math.max(1, squad.health - Math.floor((health * HUNGER) / 100)) };
    });
    return { ...hero, squads };
  });
  return { ...world, heroes };
}
