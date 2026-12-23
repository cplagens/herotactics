// Giving up a battle (GAME_DESIGN §6): saves the army, but the slowest squad pays for it.
import type { BattleEvent, RuleError } from "../commands.ts";
import { type Rules, unitDef } from "../rules.ts";
import { type BattleState, changeSquad, isStanding, type Side } from "./state.ts";

const FIRST_ROUND = 2;

export function retreatRefusal({ round, moved }: BattleState): RuleError | null {
  if (round < FIRST_ROUND) return "tooEarly";
  return moved ? "alreadyMoved" : null;
}

/** The slowest squad loses half of what health it has, so nobody is routed by it. The first of several equals. */
export function retreat(
  rules: Rules,
  battle: BattleState,
  side: Side,
): { battle: BattleState; events: BattleEvent[] } {
  const speedOf = (unit: string) => unitDef(rules, unit).speed;
  const [slowest] = battle.squads
    .filter((squad) => squad.side === side && isStanding(squad))
    .sort((a, b) => speedOf(a.unit) - speedOf(b.unit));
  if (!slowest) throw new Error("Nobody is left to retreat");
  const damage = Math.floor(slowest.health / 2);
  const health = slowest.health - damage;
  return {
    battle: changeSquad(battle, slowest.id, { health }),
    events: [{ type: "sideRetreated", side, squad: slowest.id, damage, health }],
  };
}
