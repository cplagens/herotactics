// Boons (GAME_DESIGN §6): whoever has cleared the field of a wave picks one of several. It costs no turn, and it stays on
// offer until the field is cleared again, so an item can wait for the squad that is to have it.
import type { BoonDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { distance, type Hex, hexKey } from "../hex.ts";
import { canCarry } from "../ladderGear.ts";
import { itemOf, moveCostOf, type Rules, unitDef, wearing } from "../rules.ts";
import { harmAt } from "./effects.ts";
import { type BattleState, changeSquad, isStanding, type Side, type Squad, squadOf } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** Against the side that comes in waves. */
const TAKING: Side = "attacker";

export const boonDef = (rules: Pick<Rules, "boons">, id: string): BoonDef | undefined =>
  rules.boons?.find((boon) => boon.id === id);

/** What the squad can take now, in the order in which it is offered. */
export const boonsNow = (rules: Rules, battle: BattleState, squad: Squad): readonly BoonDef[] =>
  squad.side !== TAKING
    ? []
    : (battle.waves?.offer ?? []).flatMap((id) => {
        const boon = boonDef(rules, id);
        return boon && typeof granted(rules, battle, squad, boon) !== "string" ? [boon] : [];
      });

export function takeBoon(rules: Rules, battle: BattleState, squad: Squad, id: string): Step | RuleError {
  const boon = boonDef(rules, id);
  if (!boon || squad.side !== TAKING || !battle.waves?.offer.includes(id)) return "noTarget";
  const grant = granted(rules, battle, squad, boon);
  if (typeof grant === "string") return grant;
  const taken: BattleEvent = {
    ...{ type: "boonTaken", squad: squad.id, side: squad.side, boon: id },
    ...{ orders: boon.use === "orders" ? boon.count : 0, changed: grant.changed },
  };
  let after = afterBoon(battle, taken);
  for (const event of grant.events) {
    if (event.type === "squadShielded") after = changeSquad(after, event.target, { shield: event.shield });
    if (event.type === "squadHealed") after = changeSquad(after, event.target, { health: event.health });
  }
  return { battle: after, events: [taken, ...grant.events] };
}

/** Also for the display, which knows only the event. What it does to health and shields, others tell. */
export function afterBoon(
  battle: BattleState,
  { side, orders, changed }: Extract<BattleEvent, { type: "boonTaken" }>,
): BattleState {
  const now = new Map(changed.map((squad) => [squad.id, squad]));
  return {
    ...battle,
    orders: { ...battle.orders, [side]: battle.orders[side] + orders },
    squads: battle.squads.map((squad) => now.get(squad.id) ?? squad),
    waves: battle.waves && { ...battle.waves, offer: [] },
  };
}

type Grant = { readonly changed: readonly Squad[]; readonly events: readonly BattleEvent[] };

function granted(rules: Rules, battle: BattleState, squad: Squad, boon: BoonDef): Grant | RuleError {
  const own = battle.squads.filter(({ side }) => side === squad.side);
  const standing = own.filter(isStanding);
  switch (boon.use) {
    case "orders":
      return { changed: [], events: [] };
    case "shield": {
      const { amount: shield } = boon;
      const events = standing
        .filter((one) => one.shield < shield)
        .map(({ id }): BattleEvent => ({ type: "squadShielded", squad: squad.id, target: id, shield }));
      return events.length > 0 ? { changed: [], events } : "noEffect";
    }
    case "heal": {
      const events = standing.flatMap(({ id, unit, health: before }): BattleEvent[] => {
        const full = unitDef(rules, unit).health;
        const amount = Math.min(full - before, Math.floor((full * boon.percent) / 100));
        if (amount <= 0) return [];
        return [{ type: "squadHealed", squad: squad.id, target: id, amount, health: before + amount }];
      });
      return events.length > 0 ? { changed: [], events } : "noEffect";
    }
    case "revive": {
      const worth = ({ unit }: Squad) => unitDef(rules, unit).health * unitDef(rules, unit).attack;
      const [best, ...others] = own.filter((one) => !isStanding(one));
      if (!best) return "noEffect";
      const { id, unit, side } = others.reduce((top, one) => (worth(one) > worth(top) ? one : top), best);
      const hex = freeNear(rules, battle, squad.hex, unit);
      if (!hex) return "noRoom";
      const health = Math.max(1, Math.floor((unitDef(rules, unit).health * boon.percent) / 100));
      // Not before the next round, like everybody who has just come
      return { changed: [{ ...squadOf(rules, side, { id, unit, hex, health }), acted: true }], events: [] };
    }
    case "item": {
      if (itemOf(squad.unit) !== null || !canCarry(rules, boon.item, squad.unit)) return "noEffect";
      const unit = wearing(squad.unit, boon.item);
      const [before, now] = [unitDef(rules, squad.unit), unitDef(rules, unit)];
      const reload = (now.abilities ?? []).map((_, index) => squad.reload[index] ?? 0);
      const health = Math.max(1, squad.health + now.health - before.health);
      return { changed: [{ ...squad, unit, reload, health }], events: [] };
    }
  }
}

/** The closest place where the unit can stand and nothing hurts it. */
function freeNear(rules: Rules, battle: BattleState, from: Hex, unit: string): Hex | null {
  const taken = new Set(battle.squads.filter(isStanding).map(({ hex }) => hexKey(hex)));
  const [first, ...others] = Object.values(battle.board).filter(
    ({ hex, terrain }) =>
      !taken.has(hexKey(hex)) &&
      !battle.obstacles[hexKey(hex)] &&
      moveCostOf(rules, unit, terrain) !== null &&
      harmAt(rules, battle, hex) === 0,
  );
  if (!first) return null;
  return others.reduce(
    (best, one) => (distance(one.hex, from) < distance(best.hex, from) ? one : best),
    first,
  ).hex;
}
