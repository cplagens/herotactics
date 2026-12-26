// Winning without routing everyone (GAME_DESIGN §6): a circle in the middle that brings a point for each round to whoever
// has more squads in it. Counted when a round is over, so everybody has had a turn to get in or to clear it.
import type { BattleEvent } from "../commands.ts";
import { type HexKey, hexKey } from "../hex.ts";
import { type BattleState, type Goal, isStanding, type Side } from "./state.ts";

/** The AI asks for every state it looks at, and the circle stays where it is. */
const known = new WeakMap<Goal["hexes"], ReadonlySet<HexKey>>();
function placesOf({ hexes }: Goal): ReadonlySet<HexKey> {
  const places = known.get(hexes) ?? new Set(hexes);
  known.set(hexes, places);
  return places;
}

/** Who has more squads in the circle, null if nobody has. */
export function holderOf({ goal, squads }: Pick<BattleState, "goal" | "squads">): Side | null {
  if (!goal) return null;
  const places = placesOf(goal);
  let lead = 0;
  for (const squad of squads) {
    if (isStanding(squad) && places.has(hexKey(squad.hex))) lead += squad.side === "attacker" ? 1 : -1;
  }
  return lead === 0 ? null : lead > 0 ? "attacker" : "defender";
}

/** A round is over: the point goes to whoever holds the circle, and enough of them are the victory. */
export function countPoint(battle: BattleState): {
  readonly battle: BattleState;
  readonly events: readonly BattleEvent[];
  readonly winner: Side | null;
} {
  const { goal } = battle;
  const side = goal && holderOf(battle);
  if (!goal || !side) return { battle, events: [], winner: null };
  const points = goal.points[side] + 1;
  return {
    battle: { ...battle, goal: { ...goal, points: { ...goal.points, [side]: points } } },
    events: [{ type: "pointWon", side, points, needed: goal.needed }],
    winner: points >= goal.needed ? side : null,
  };
}
