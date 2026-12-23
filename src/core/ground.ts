// What a step costs on any map: the same on the world map and in battle (GAME_DESIGN §6), so that players learn it once.
import type { Field } from "./map.ts";
import { moveCostOf, type Rules } from "./rules.ts";

/** Extra points for one level up. */
export const CLIMB = 1;
/** From this difference in height on, up or down, a step is impossible. */
export const CLIFF = 2;

/** Null: this unit cannot take the step. */
export function groundCost(rules: Rules, unit: string, from: Field | undefined, to: Field): number | null {
  const cost = moveCostOf(rules, unit, to.terrain);
  const climb = to.height - (from?.height ?? 0);
  if (cost === null || Math.abs(climb) >= CLIFF) return null;
  return cost + Math.max(0, climb) * CLIMB;
}
