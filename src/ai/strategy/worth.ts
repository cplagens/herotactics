// What things are worth to the AI, all in the same coin: one unit of money. It knows roles, no names of a story.
import type { Rules } from "../../core/rules.ts";

type ResourceDef = Rules["resources"][number];
type ChoiceDef = Rules["finds"][number]["choices"][number];
type Amounts = Readonly<Record<string, number>>;

const ROLES: Readonly<Record<ResourceDef["role"], number>> = { money: 1, build: 10, upkeep: 10, rare: 40 };

/** Days for which an income is counted. */
export const HORIZON = 10;

const HEAL = 2;
const HURT = 3;
const EXPERIENCE = 1;
const REVEAL = 8;
const SQUAD = 90;

export function worthOf(rules: Rules, amounts: Amounts): number {
  return rules.resources.reduce((sum, { id, role }) => sum + (amounts[id] ?? 0) * ROLES[role], 0);
}

/** `wounds`: percent of health that is missing. */
export function choiceWorth(rules: Rules, choice: ChoiceDef, wounds: number): number {
  const { cost = {}, give = {}, heal = 0, hurt = 0, experience = 0, reveal = 0, joins } = choice;
  return (
    worthOf(rules, give) -
    worthOf(rules, cost) +
    HEAL * Math.min(heal, wounds) -
    HURT * hurt +
    EXPERIENCE * experience +
    REVEAL * reveal +
    (joins ? SQUAD : 0)
  );
}
