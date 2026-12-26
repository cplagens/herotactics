// When a side should leave the field (GAME_DESIGN §6). Without this, every won battle ends in a hunt for the last squads.
import { holderOf } from "../../core/battle/goal.ts";
import { everybody } from "../../core/battle/reserves.ts";
import { retreatRefusal } from "../../core/battle/retreat.ts";
import { type BattleState, findSquad, isStanding, otherSide, type Side } from "../../core/battle/state.ts";
import type { Rules } from "../../core/rules.ts";
import { distancesOf } from "./distances.ts";

/** Measured in 112 battles: of 108 in which a side fell to a third of the other, it still won one. */
const HOPELESS = 3;

export function givesUp(rules: Rules, battle: BattleState): boolean {
  const side = findSquad(battle, battle.active)?.side;
  if (!side || retreatRefusal(battle)) return false;
  // Help is on the way
  if (side === "defender" && battle.waves?.coming.length) return false;
  // One good blow can still decide it
  if (battle.captains) return false;
  // A few can still win by points
  const { goal } = battle;
  if (goal && (holderOf(battle) === side || goal.points[side] > goal.points[otherSide(side)])) return false;
  return strengthOf(rules, battle, side) * HOPELESS <= strengthOf(rules, battle, otherSide(side));
}

function strengthOf(rules: Rules, battle: BattleState, side: Side): number {
  const { profile } = distancesOf(rules, battle.board);
  return everybody(battle)
    .filter((squad) => squad.side === side && isStanding(squad))
    .reduce((sum, { unit, health }) => sum + health * profile(unit).attack, 0);
}
