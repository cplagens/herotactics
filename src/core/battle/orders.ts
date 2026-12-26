// Orders (GAME_DESIGN §6): each side has brought one, for a few times in a battle. It costs no turn and touches everybody it
// fits at once, so what matters is the moment.
import type { OrderDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { distance, hexKey } from "../hex.ts";
import { type Rules, unitDef } from "../rules.ts";
import { shoveOn } from "./current.ts";
import { hurt, routed } from "./effects.ts";
import { ignite } from "./fire.ts";
import { type BattleState, changeSquad, findSquad, isStanding, type Side, type Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

export function orderOf(
  rules: Pick<Rules, "factions">,
  { sides, calls }: Pick<BattleState, "sides" | "calls">,
  side: Side,
): OrderDef | null {
  const { orders = [] } = rules.factions.find(({ id }) => id === sides[side]) ?? {};
  return orders.find(({ id }) => id === calls[side]) ?? orders[0] ?? null;
}

/** An own squad beside the enemy pushes it away: the first one that can. Null: nobody. */
function repelled(rules: Rules, battle: BattleState, foe: Squad, distance: number): Step | null {
  if (unitDef(rules, foe.unit).steady) return null;
  for (const own of battle.squads) {
    if (own.side === foe.side || !isStanding(own) || !isBeside(own, foe)) continue;
    const step = shoveOn(rules, battle, own, foe, { use: "push", range: 1, distance });
    if (typeof step !== "string") return step;
  }
  return null;
}
const isBeside = (one: Squad, other: Squad) => distance(one.hex, other.hex) === 1;

/** Whom the order of this side would touch now. */
export function orderTargets(rules: Rules, battle: BattleState, side: Side): readonly Squad[] {
  const order = orderOf(rules, battle, side);
  if (!order) return [];
  const standing = battle.squads.filter(isStanding);
  const own = standing.filter((squad) => squad.side === side);
  const foes = standing.filter((squad) => squad.side !== side);
  const besideOwn = ({ id, hex }: Squad) =>
    own.some((other) => other.id !== id && distance(other.hex, hex) === 1);
  const isHurt = ({ unit, health }: Squad) => health < unitDef(rules, unit).health;
  switch (order.use) {
    case "shield":
      return own.filter((squad) => besideOwn(squad) && squad.shield < order.amount);
    case "heal":
      return own.filter(isHurt);
    case "guard":
      return own.filter(({ defending }) => !defending);
    case "repel":
      return foes.filter((squad) => repelled(rules, battle, squad, order.distance) !== null);
    case "reload":
      return own.filter(({ reload }) => reload.some((turns) => turns > 0));
    case "strike":
      return foes.filter(besideOwn);
    case "poison":
      return foes.filter(
        (squad) =>
          isHurt(squad) &&
          ((squad.poison?.damage ?? 0) < order.amount || (squad.poison?.turns ?? 0) < order.turns),
      );
    case "burn":
      return foes.filter(({ hex }) => battle.fires[hexKey(hex)] === undefined);
  }
}

export function orderRefusal(rules: Rules, battle: BattleState, side: Side): RuleError | null {
  if (!orderOf(rules, battle, side) || battle.orders[side] <= 0) return "noOrder";
  return orderTargets(rules, battle, side).length > 0 ? null : "noEffect";
}

/** The squad whose turn it is gives it, and its turn goes on. */
export function giveOrder(rules: Rules, before: BattleState, { id: squad, side }: Squad): Step | RuleError {
  const refusal = orderRefusal(rules, before, side);
  const order = orderOf(rules, before, side);
  if (refusal || !order) return refusal ?? "noOrder";
  const targets = orderTargets(rules, before, side);
  const ready = order.use === "reload" ? targets.map(({ id }) => id) : [];
  const given: BattleEvent = { type: "orderGiven", squad, side, ready };
  const events: BattleEvent[] = [given];
  let battle = afterOrder(before, given);
  if (order.use === "burn") {
    const { harm, rounds } = order;
    const lit = ignite(
      rules,
      battle,
      targets.map(({ hex }) => hex),
      { harm, rounds },
    );
    return { battle: lit.battle, events: [...events, ...lit.events] };
  }
  for (const target of targets) {
    const { id } = target;
    if (order.use === "repel") {
      // Where it stands by now: somebody else may have been pushed out of its way, or into it
      const now = findSquad(battle, id);
      const step = now && isStanding(now) ? repelled(rules, battle, now, order.distance) : null;
      battle = step?.battle ?? battle;
      events.push(...(step?.events ?? []));
    } else if (order.use === "guard") {
      battle = changeSquad(battle, id, { defending: true });
      events.push({ type: "squadDefended", squad: id });
    } else if (order.use === "shield") {
      battle = changeSquad(battle, id, { shield: order.amount });
      events.push({ type: "squadShielded", squad, target: id, shield: order.amount });
    } else if (order.use === "heal") {
      const amount = Math.min(order.amount, unitDef(rules, target.unit).health - target.health);
      const health = target.health + amount;
      battle = changeSquad(battle, id, { health });
      events.push({ type: "squadHealed", squad, target: id, amount, health });
    } else if (order.use === "strike") {
      const hit = hurt(battle, id, order.harm);
      battle = hit.battle;
      events.push(
        { type: "squadHit", squad, target: id, ...hit.loss, counter: false },
        ...routed(hit.loss.health, id),
      );
    } else if (order.use === "poison") {
      // As with abilities: the higher damage and the longer duration count
      const damage = Math.max(target.poison?.damage ?? 0, order.amount);
      const turns = Math.max(target.poison?.turns ?? 0, order.turns);
      battle = changeSquad(battle, id, { poison: { damage, turns } });
      events.push({ type: "squadPoisoned", squad, target: id, damage, turns });
    }
  }
  return { battle, events };
}

/** Also for the display, which knows only the event. What it does to squads and ground, others tell. */
export function afterOrder(
  battle: BattleState,
  { side, ready }: Extract<BattleEvent, { type: "orderGiven" }>,
): BattleState {
  const { orders, squads } = battle;
  return {
    ...battle,
    orders: { ...orders, [side]: orders[side] - 1 },
    squads: squads.map((squad) =>
      ready.includes(squad.id) ? { ...squad, reload: squad.reload.map(() => 0) } : squad,
    ),
  };
}
