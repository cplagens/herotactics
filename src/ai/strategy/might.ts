// What the AI makes of the strength of an army it puts together (ARCHITECTURE §6).
import type { Rules } from "../../core/rules.ts";
import { type Fighter, mightOf } from "../../core/world/might.ts";

/** Percent less for each squad of the same kind before it, and what is left of the last ones. */
const SAME = 20;
const LEAST = 20;

/**
 * The might of an army for whoever hires: many of a kind count less. A mixed army has an answer to more of what it
 * meets, and the plain numbers know nothing of reach or ground.
 */
export function mixedMightOf(rules: Rules, army: readonly Fighter[]): number {
  const seen = new Map<string, number>();
  return mightOf(rules, army, ({ unit }) => {
    const before = seen.get(unit) ?? 0;
    seen.set(unit, before + 1);
    return Math.max(LEAST, 100 - SAME * before);
  });
}
