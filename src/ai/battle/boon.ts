// Which boon the AI takes (GAME_DESIGN §6): at once, and what brings most in health. Not part of the search: it leaves the
// turn as it is.
import { boonsNow } from "../../core/battle/boons.ts";
import { type BattleState, findSquad, isStanding, type Squad } from "../../core/battle/state.ts";
import type { BattleCommand } from "../../core/commands.ts";
import { type Rules, unitDef } from "../../core/rules.ts";

type Boon = ReturnType<typeof boonsNow>[number];

/** What an order or a piece of equipment is worth, for the comparison with health. */
const ORDER = 25;
const ITEM = 20;

export function boonNow(rules: Rules, battle: BattleState): BattleCommand | null {
  const squad = findSquad(battle, battle.active);
  const [first, ...others] = squad ? boonsNow(rules, battle, squad) : [];
  if (!squad || !first) return null;
  const own = battle.squads.filter(({ side }) => side === squad.side);
  const worth = (boon: Boon) => worthOf(rules, own, boon);
  const best = others.reduce((top, one) => (worth(one) > worth(top) ? one : top), first);
  return { type: "takeBoon", squad: squad.id, boon: best.id };
}

function worthOf(rules: Rules, own: readonly Squad[], boon: Boon): number {
  const standing = own.filter(isStanding);
  const full = ({ unit }: Squad) => unitDef(rules, unit).health;
  const total = (value: (squad: Squad) => number) => standing.reduce((sum, one) => sum + value(one), 0);
  switch (boon.use) {
    case "shield":
      return total(({ shield }) => Math.max(0, boon.amount - shield));
    case "heal":
      return total((one) => Math.min(full(one) - one.health, Math.floor((full(one) * boon.percent) / 100)));
    case "revive": {
      const fallen = own.filter((one) => !isStanding(one)).map(full);
      // One more who strikes is worth more than the same health on others
      return Math.floor((Math.max(0, ...fallen) * boon.percent) / 50);
    }
    case "orders":
      return boon.count * ORDER;
    case "item":
      return ITEM;
  }
}
