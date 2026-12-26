// When the AI gives its order (GAME_DESIGN §6). Not part of the search: an order leaves the turn as it is, so the only
// question is whether a better moment for it will come.
import { orderOf, orderRefusal, orderTargets } from "../../core/battle/orders.ts";
import { type BattleState, findSquad, isStanding, type Squad } from "../../core/battle/state.ts";
import { distance } from "../../core/hex.ts";
import { type Rules, unitDef } from "../../core/rules.ts";

type OrderDef = NonNullable<ReturnType<typeof orderOf>>;

/** Percent of the most it could ever bring that the order has to bring now, and how much less in each further round. */
const PATIENCE = 75;
const FALLING = 12;
const LEAST = 15;
/** Hexes between two squads when the next blow is near. */
const CLOSE = 2;

export function ordersNow(rules: Rules, battle: BattleState): boolean {
  const side = findSquad(battle, battle.active)?.side;
  const order = side && orderOf(rules, battle, side);
  if (!order || orderRefusal(rules, battle, side)) return false;
  const now = orderTargets(rules, battle, side).reduce(
    (sum, squad) => sum + partOf(rules, battle, order, squad),
    0,
  );
  const helps =
    order.use === "shield" || order.use === "heal" || order.use === "reload" || order.use === "guard";
  const all = battle.squads.filter((squad) => isStanding(squad) && (squad.side === side) === helps).length;
  return now >= all * Math.max(LEAST, PATIENCE - FALLING * (battle.round - 1));
}

/** In percent, what the order does to one squad. */
function partOf(rules: Rules, battle: BattleState, order: OrderDef, squad: Squad): number {
  const { unit, health, shield, reload } = squad;
  // Nobody needs cover before anybody can strike
  if (order.use === "guard")
    return battle.squads.some(
      (foe) => foe.side !== squad.side && isStanding(foe) && distance(foe.hex, squad.hex) <= CLOSE,
    )
      ? 100
      : 0;
  if (order.use === "shield") return Math.floor((100 * (order.amount - shield)) / order.amount);
  if (order.use === "heal")
    return Math.floor((100 * Math.min(order.amount, unitDef(rules, unit).health - health)) / order.amount);
  // Two turns of reloading are what the strongest abilities take
  if (order.use === "reload") return Math.min(100, 50 * reload.reduce((sum, turns) => sum + turns, 0));
  return 100;
}
