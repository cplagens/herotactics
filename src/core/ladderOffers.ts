// What the purse of a ladder is enough for right now: so a menu can say behind which of its entries something waits.
import type { LadderDef } from "../story/types.ts";
import { canTrain, costOf, type LadderSquad, type LadderState, recruitsOf, risesOf } from "./ladder.ts";
import { waresOf } from "./ladderGear.ts";
import type { Rules } from "./rules.ts";
import { canPay } from "./world/economy.ts";

export type Offers = {
  /** Kinds that can join. */
  readonly recruits: number;
  /** Squads that can rise or train. */
  readonly rises: number;
  /** Pieces that can be bought. */
  readonly wares: number;
};

/** Whether a squad can become better now, with what is in the purse. */
export function canImprove(rules: Rules, def: LadderDef, state: LadderState, squad: LadderSquad): boolean {
  const { purse } = state;
  if (risesOf(rules, squad).some((unit) => canPay(purse, costOf(rules, unit)))) return true;
  return def.levels !== undefined && canTrain(rules, def, squad) && canPay(purse, def.levels.cost);
}

export const offersOf = (rules: Rules, def: LadderDef, state: LadderState, victories: number): Offers => ({
  recruits: recruitsOf(def, state, victories).filter((unit) => canPay(state.purse, costOf(rules, unit)))
    .length,
  rises: state.squads.filter((squad) => canImprove(rules, def, state, squad)).length,
  // Without anybody to carry it there is no point yet
  wares:
    state.squads.length === 0
      ? 0
      : waresOf(rules, def, state).filter(({ cost }) => canPay(state.purse, cost)).length,
});
