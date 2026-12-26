// Mist (GAME_DESIGN §6): it comes and lifts again after every so many rounds. While it lies there nobody reaches further than
// they can see, neither with an attack nor with an ability. Everybody can count along.
import type { BattleEvent } from "../commands.ts";
import type { Rules } from "../rules.ts";
import type { BattleState } from "./state.ts";

/** Hexes that everybody can see in `round`. Infinite while the air is clear, as it is in the beginning. */
export function sightIn({ mist }: Pick<BattleState, "mist">, round: number): number {
  if (!mist || round < 1) return Number.POSITIVE_INFINITY;
  return Math.floor((round - 1) / mist.every) % 2 === 1 ? mist.sight : Number.POSITIVE_INFINITY;
}

export const sightNow = (battle: Pick<BattleState, "mist" | "round">): number =>
  sightIn(battle, battle.round);

/** Rounds until it comes or lifts, this one included. Null: never. */
export const mistTurnsIn = ({ mist, round }: Pick<BattleState, "mist" | "round">): number | null =>
  mist && mist.every - ((round - 1) % mist.every);

/** A round has begun: only says so, because everything else follows from the number of the round. */
export function rollIn(
  _rules: Rules,
  battle: BattleState,
): { readonly battle: BattleState; readonly events: readonly BattleEvent[] } {
  const [before, now] = [sightIn(battle, battle.round - 1), sightNow(battle)];
  if (before === now) return { battle, events: [] };
  return { battle, events: [{ type: "mistMoved", sight: Number.isFinite(now) ? now : null }] };
}
