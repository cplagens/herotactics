// What the squads of a ladder can carry (GAME_DESIGN §6). Every piece exists once and may change hands before each
// battle, so the question is never "how many" but "who".
import type { ItemDef, LadderDef } from "../story/types.ts";
import { type LadderSquad, type LadderState, pay, stepOf } from "./ladder.ts";
import { itemDef, kindOf, type Rules, unitDef, wearing } from "./rules.ts";

/** Pieces that can be bought now, whether or not the purse is full enough. */
export function waresOf(rules: Rules, def: LadderDef, state: LadderState): readonly ItemDef[] {
  if (!stepOf(def, state)) return [];
  // In a division all battles of the series lie behind
  const battle = (state.division ?? 0) > 0 ? def.steps.length : state.won + 1;
  return (def.gear ?? [])
    .filter(({ item, from }) => from <= battle && !Object.hasOwn(state.gear ?? {}, item))
    .map(({ item }) => itemDef(rules, item));
}

export function buy(rules: Rules, def: LadderDef, state: LadderState, item: string): LadderState {
  const ware = waresOf(rules, def, state).find(({ id }) => id === item);
  if (!ware) throw new Error(`"${item}" is not for sale now`);
  return { ...state, purse: pay(state, ware.cost, item), gear: { ...state.gear, [item]: null } };
}

export const canCarry = (rules: Rules, item: string, unit: string): boolean =>
  !itemDef(rules, item).far || unitDef(rules, kindOf(unit)).range > 1;

export const gearOf = ({ gear = {} }: Pick<LadderState, "gear">, id: string): string | null =>
  Object.keys(gear).find((item) => gear[item] === id) ?? null;

/** To somebody else, or null: nobody carries it. Whoever carried something before puts it away. */
export function give(rules: Rules, state: LadderState, item: string, id: string | null): LadderState {
  const { gear = {}, squads } = state;
  if (!Object.hasOwn(gear, item)) throw new Error(`Nobody has bought "${item}"`);
  if (id === null) return { ...state, gear: { ...gear, [item]: null } };
  const squad = squads.find((one) => one.id === id);
  if (!squad || !canCarry(rules, item, squad.unit)) throw new Error(`"${id}" cannot carry "${item}"`);
  return { ...state, gear: { ...putAway(state, [id]).gear, [item]: id } };
}

/** What these squads carry belongs to nobody again: they leave, or carry something else. */
export function putAway<S extends Pick<LadderState, "gear">>(state: S, ids: readonly string[]): S {
  if (!state.gear) return state;
  const gear = Object.entries(state.gear).map(([item, by]) => [item, by && ids.includes(by) ? null : by]);
  return { ...state, gear: Object.fromEntries(gear) };
}

/** The unit as it goes into battle. */
export const armedUnit = (state: LadderState, { id, unit }: Pick<LadderSquad, "id" | "unit">): string =>
  wearing(unit, gearOf(state, id));

/** From storage. Whatever cannot be right is left out: a piece less is better than an army less. */
export function readGear(
  rules: Rules,
  def: LadderDef,
  squads: readonly LadderSquad[],
  stored: unknown,
): Pick<LadderState, "gear"> {
  if (!def.gear || typeof stored !== "object" || stored === null) return {};
  const carried = new Set<string>();
  const gear = Object.entries(stored).flatMap(([item, by]): [string, string | null][] => {
    if (!def.gear?.some((one) => one.item === item)) return [];
    const squad = squads.find(({ id }) => id === by);
    if (!squad || carried.has(squad.id) || !canCarry(rules, item, squad.unit)) return [[item, null]];
    carried.add(squad.id);
    return [[item, squad.id]];
  });
  return { gear: Object.fromEntries(gear) };
}
