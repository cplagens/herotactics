// Places to find with choices (GAME_DESIGN §4.2). The effects are a small catalogue, the story puts them together.
import type { ChoiceDef } from "../../story/types.ts";
import type { RuleError } from "../commands.ts";
import { distance, hexKey } from "../hex.ts";
import { findDef, type Rules, unitDef } from "../rules.ts";
import { healed, MAX_SQUADS } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { canPay, change, minus, purseOf } from "./economy.ts";
import { levelOf } from "./learning.ts";
import { type Find, findOn, guardOn, type Hero, type WorldState, worldFields } from "./state.ts";

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** What the hero stands on, undefined as long as somebody guards it. */
export function findOf(world: WorldState, hero: Hero): Find | undefined {
  return guardOn(world, hero.hex) ? undefined : findOn(world, hero.hex);
}

export const choicesOf = (rules: Rules, { find }: Find): readonly ChoiceDef[] => findDef(rules, find).choices;

export function choiceRefusal(world: WorldState, hero: Hero, choice: ChoiceDef): RuleError | null {
  if (choice.joins?.[hero.faction] && hero.squads.length >= MAX_SQUADS) return "armyFull";
  return canPay(purseOf(world, hero.faction), choice.cost ?? {}) ? null : "tooPoor";
}

export function choose(rules: Rules, before: WorldState, hero: Hero, id: string): Step | RuleError {
  const find = findOf(before, hero);
  const choice = find && choicesOf(rules, find).find((one) => one.id === id);
  if (!find || !choice) return "nothingHere";
  const refusal = choiceRefusal(before, hero, choice);
  if (refusal) return refusal;

  const { faction } = hero;
  const { cost = {}, give = {}, reveal = 0, experience = 0 } = choice;
  const paid = change(change(before, faction, minus(cost)), faction, give);
  const explored = reveal ? withSight(rules, paid, hero, reveal) : paid;
  const after = affected(rules, before, hero, choice);
  const joined = after.squads.length > hero.squads.length;
  const world: WorldState = {
    ...explored,
    heroes: explored.heroes.map((one) => (one.id === hero.id ? after : one)),
    finds: explored.finds.filter((one) => one !== find),
    nextId: before.nextId + (joined ? 1 : 0),
  };
  const events: WorldEvent[] = [
    {
      type: "findUsed",
      faction,
      hero: hero.id,
      find: find.find,
      choice: id,
      revealed: explored !== paid,
    },
  ];
  if (experience > 0) {
    const level = levelOf(after) > levelOf(hero) ? levelOf(after) : null;
    events.push({
      type: "experienceGained",
      faction,
      hero: hero.id,
      unit: hero.unit,
      amount: experience,
      level,
    });
  }
  return { world, events };
}

function affected(rules: Rules, world: WorldState, hero: Hero, choice: ChoiceDef): Hero {
  const { heal = 0, hurt = 0, experience = 0, joins } = choice;
  const touch = <T extends { readonly unit: string; readonly health: number; readonly experience: number }>(
    one: T,
  ): T => {
    const loss = Math.ceil((unitDef(rules, one.unit).health * hurt) / 100);
    const { health } = healed(rules, one, heal);
    return { ...one, health: Math.max(1, health - loss), experience: one.experience + experience };
  };
  const unit = joins?.[hero.faction];
  const squads = hero.squads.map(touch);
  if (!unit) return { ...touch(hero), squads };
  const { health } = unitDef(rules, unit);
  return { ...touch(hero), squads: [...squads, { id: `s${world.nextId}`, unit, health, experience: 0 }] };
}

/** The very same world if there was nothing new to see. */
function withSight(rules: Rules, world: WorldState, { hex, faction }: Hero, far: number): WorldState {
  const known = world.explored[faction] ?? [];
  const before = new Set(known);
  const added = [...worldFields(rules, world).values()]
    .filter((field) => distance(field.hex, hex) <= far)
    .map((field) => hexKey(field.hex))
    .filter((key) => !before.has(key));
  if (added.length === 0) return world;
  return { ...world, explored: { ...world.explored, [faction]: [...known, ...added] } };
}
