// Winning without routing everyone (GAME_DESIGN §6): a circle in the middle that brings a point for each round to whoever
// has more squads in it, or several of them, and then whoever holds more. Counted when a round is over, so everybody has had a turn to get in or to clear it.
import type { BattleEvent } from "../commands.ts";
import { type HexKey, hexFrom, hexKey, neighbours } from "../hex.ts";
import { type BattleState, type Goal, isStanding, type Side } from "./state.ts";

/** The AI asks for every state it looks at, and the circles stay where they are. */
const known = new WeakMap<Goal["hexes"], readonly ReadonlySet<HexKey>[]>();

/** Hexes that hang together are one circle. Mostly there is only one. */
function circlesIn({ hexes }: Goal): readonly ReadonlySet<HexKey>[] {
  const before = known.get(hexes);
  if (before) return before;
  const left = new Set(hexes);
  const circles: ReadonlySet<HexKey>[] = [];
  for (const first of hexes) {
    if (!left.delete(first)) continue;
    const circle = new Set([first]);
    // Grows while it is walked through
    for (const key of circle) {
      for (const next of neighbours(hexFrom(key)).map(hexKey)) if (left.delete(next)) circle.add(next);
    }
    circles.push(circle);
  }
  known.set(hexes, circles);
  return circles;
}

export type Circle = {
  readonly hexes: ReadonlySet<HexKey>;
  /** Squads of the attacker in it, less those of the defender. */
  readonly lead: number;
};

type Around = Pick<BattleState, "goal" | "squads">;

export function circlesOf({ goal, squads }: Around): readonly Circle[] {
  if (!goal) return [];
  return circlesIn(goal).map((hexes) => {
    let lead = 0;
    for (const squad of squads) {
      if (isStanding(squad) && hexes.has(hexKey(squad.hex))) lead += squad.side === "attacker" ? 1 : -1;
    }
    return { hexes, lead };
  });
}

export const leaderOf = (lead: number): Side | null =>
  lead === 0 ? null : lead > 0 ? "attacker" : "defender";

/** How many circles more the attacker holds. A circle belongs to whoever has more squads in it. */
export const balanceOf = (circles: readonly Circle[]): number =>
  circles.reduce((sum, { lead }) => sum + Math.sign(lead), 0);

/** Who holds more of the circles, null if nobody does. */
export const holderOf = (battle: Around): Side | null => leaderOf(balanceOf(circlesOf(battle)));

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
