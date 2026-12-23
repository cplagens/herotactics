// Experience (GAME_DESIGN §5): heroes learn skills, squads become something better.
import type { Amounts, SkillDef, SkillPath } from "../../story/types.ts";
import type { BattleState, Side } from "../battle/state.ts";
import type { RuleError } from "../commands.ts";
import { findSkill, type Rules, unitDef } from "../rules.ts";
import { guestOf, offersOf } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { canPay, change, minus, purseOf } from "./economy.ts";
import { type ArmySquad, changeHero, cityOn, type Hero, type WorldState } from "./state.ts";

/** From level n to the next one a hero needs n times this. */
const STEP = 50;
const PATHS: readonly SkillPath[] = ["war", "magic", "world"];

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** Experience at which a level begins. Level 1 = 0. */
export const experienceFor = (level: number): number => (STEP * level * (level - 1)) / 2;

export function levelOf({ experience }: Pick<Hero, "experience">): number {
  let level = 1;
  while (experienceFor(level + 1) <= experience) level++;
  return level;
}

/**
 * Two skills to choose from, or none if there is nothing to choose now. Never by chance: each level leaves out another
 * path, and each path goes on where the hero has left it.
 */
export function skillOffers(rules: Rules, hero: Hero): SkillDef[] {
  const choice = hero.skills.length;
  if (choice >= levelOf(hero) - 1) return [];
  const next = PATHS.flatMap(
    (path) =>
      rules.skills.find(
        (skill) => skill.faction === hero.faction && skill.path === path && !hero.skills.includes(skill.id),
      ) ?? [],
  );
  const leftOut = PATHS[(choice + 1) % PATHS.length];
  return next.length > 2 ? next.filter(({ path }) => path !== leftOut) : next;
}

export function learn(rules: Rules, world: WorldState, hero: Hero, id: string): Step | RuleError {
  if (!skillOffers(rules, hero).some((skill) => skill.id === id)) return "notOffered";
  const { faction } = hero;
  return {
    world: changeHero(world, hero.id, { skills: [...hero.skills, id] }),
    events: [{ type: "skillLearned", faction, hero: hero.id, unit: hero.unit, skill: id }],
  };
}

/** What all skills of a hero give together. */
export function skillSum(
  rules: Rules,
  { skills }: Pick<Hero, "skills">,
  value: "shield" | "teach" | "power" | "heal" | "march" | "sight",
): number {
  return skills.reduce((sum, id) => sum + (findSkill(rules, id)[value] ?? 0), 0);
}

export function evolveRefusal(
  rules: Rules,
  world: WorldState,
  hero: Hero,
  squad: ArmySquad,
  unit: string,
): RuleError | null {
  const { evolves } = unitDef(rules, squad.unit);
  if (!evolves?.to.includes(unit)) return "notOffered";
  if (squad.experience < evolves.experience) return "notReady";
  const city = cityOn(world, hero.hex);
  if (!city || guestOf(world, city)?.id !== hero.id) return "notInCity";
  if (!offersOf(rules, city).includes(unit)) return "needsOther";
  return canPay(purseOf(world, hero.faction), evolveCost(rules, squad.unit, unit)) ? null : "tooPoor";
}

/** What the new form costs more than the old one. */
export function evolveCost(rules: Rules, from: string, to: string): Amounts {
  const paid = unitDef(rules, from).cost ?? {};
  return Object.fromEntries(
    Object.entries(unitDef(rules, to).cost ?? {})
      .map(([resource, amount]) => [resource, amount - (paid[resource] ?? 0)] as const)
      .filter(([, amount]) => amount > 0),
  );
}

export function evolve(
  rules: Rules,
  world: WorldState,
  hero: Hero,
  id: string,
  unit: string,
): Step | RuleError {
  const squad = hero.squads.find((one) => one.id === id);
  if (!squad) return "noSquad";
  const refusal = evolveRefusal(rules, world, hero, squad, unit);
  if (refusal) return refusal;
  const { faction } = hero;
  // Wounds stay: only what the new form has more is added
  const more = unitDef(rules, unit).health - unitDef(rules, squad.unit).health;
  const evolved = { ...squad, unit, health: Math.max(1, squad.health + more), experience: 0 };
  const squads = hero.squads.map((one) => (one === squad ? evolved : one));
  const paid = change(world, faction, minus(evolveCost(rules, squad.unit, unit)));
  return {
    world: changeHero(paid, hero.id, { squads }),
    events: [{ type: "squadEvolved", faction, hero: hero.id, unit: squad.unit, to: unit }],
  };
}

/** What there was to learn from a battle: the full health of every enemy squad that was routed. */
export function lessonOf(rules: Rules, { squads }: BattleState, side: Side): number {
  return squads
    .filter((squad) => squad.side !== side && squad.health <= 0)
    .reduce((sum, { unit }) => sum + unitDef(rules, unit).health, 0);
}

/** `stood`: ids of those who were still on the field at the end. Only they learn. */
export function taught(rules: Rules, hero: Hero, lesson: number, stood: ReadonlySet<string>): Hero {
  const more = Math.floor((lesson * (100 + skillSum(rules, hero, "teach"))) / 100);
  const learned = <T extends { readonly id: string; readonly experience: number }>(one: T, amount: number) =>
    stood.has(one.id) ? { ...one, experience: one.experience + amount } : one;
  return { ...learned(hero, lesson), squads: hero.squads.map((squad) => learned(squad, more)) };
}
