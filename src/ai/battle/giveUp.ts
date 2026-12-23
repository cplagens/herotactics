// When a side should leave the field (GAME_DESIGN §6). Without this, every won battle ends in a hunt for the last squads.
import { retreatRefusal } from "../../core/battle/retreat.ts";
import { type BattleState, findSquad, isStanding, otherSide, type Side } from "../../core/battle/state.ts";
import type { Rules } from "../../core/rules.ts";
import { distancesOf } from "./distances.ts";

/** Measured in 112 battles: of 108 in which a side fell to a third of the other, it still won one. */
const HOPELESS = 3;

export function givesUp(rules: Rules, battle: BattleState): boolean {
  const side = findSquad(battle, battle.active)?.side;
  if (!side || retreatRefusal(battle)) return false;
  return strengthOf(rules, battle, side) * HOPELESS <= strengthOf(rules, battle, otherSide(side));
}

function strengthOf(rules: Rules, battle: BattleState, side: Side): number {
  const { profile } = distancesOf(rules, battle.board);
  return battle.squads
    .filter((squad) => squad.side === side && isStanding(squad))
    .reduce((sum, { unit, health }) => sum + health * profile(unit).attack, 0);
}
