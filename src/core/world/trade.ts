// Buying and selling for money (GAME_DESIGN §4.4), and what a resource is worth to anyone. Dealers live well by it:
// the price is a multiple of the worth, and falls with every treaty.

import type { RuleError } from "../commands.ts";
import { type Rules, resourceRole } from "../rules.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import { treatyOf } from "./diplomacy.ts";
import { canPay, change, moneyOf, purseOf } from "./economy.ts";
import type { WorldState } from "./state.ts";
import { hasCity } from "./victory.ts";

/** In money, by role: about two days of an outpost for a day of its yield. */
export const WORTH: Readonly<Record<Rules["resources"][number]["role"], number>> = {
  money: 1,
  build: 10,
  upkeep: 10,
  rare: 40,
};
/** Percent of the worth that a buyer pays. Fighting for an outpost has to stay the better way. */
const RATE = 300;
const PARTNER = 50;
const LEAST = 150;

/** `rate`: percent. A buyer pays it on top, a seller gets that much less. */
export function rateOf(rules: Rules, world: WorldState, faction: FactionId): number {
  const { trade = 0 } = rules.factions.find(({ id }) => id === faction) ?? {};
  const partners = world.factions.filter((other) => treatyOf(world, faction, other)).length;
  return Math.max(LEAST, RATE - trade - PARTNER * partners);
}

/** What a purse gains by it: `amount` above 0 is bought, below 0 sold. */
export function dealOf(
  rules: Rules,
  world: WorldState,
  faction: FactionId,
  resource: string,
  amount: number,
): Readonly<Record<string, number>> {
  const worth = WORTH[resourceRole(rules, resource)] * Math.abs(amount);
  const rate = rateOf(rules, world, faction);
  const money = amount > 0 ? 0 - Math.ceil((worth * rate) / 100) : Math.floor((worth * 100) / rate);
  return { [moneyOf(rules)]: money, [resource]: amount };
}

export function tradeRefusal(
  rules: Rules,
  world: WorldState,
  resource: string,
  amount: number,
): RuleError | null {
  const known = rules.resources.some(({ id, role }) => id === resource && role !== "money");
  if (!known || !Number.isSafeInteger(amount) || amount === 0) return "notOffered";
  if (!hasCity(world, world.turn)) return "noCity";
  const deal = dealOf(rules, world, world.turn, resource, amount);
  const price = Object.fromEntries(Object.entries(deal).map(([id, gain]) => [id, Math.max(0, 0 - gain)]));
  return canPay(purseOf(world, world.turn), price) ? null : "tooPoor";
}

export function trade(
  rules: Rules,
  world: WorldState,
  resource: string,
  amount: number,
): { readonly world: WorldState; readonly events: readonly WorldEvent[] } | RuleError {
  const refusal = tradeRefusal(rules, world, resource, amount);
  if (refusal) return refusal;
  const { turn: faction } = world;
  const deal = dealOf(rules, world, faction, resource, amount);
  return { world: change(world, faction, deal), events: [{ type: "traded", faction, deal }] };
}
