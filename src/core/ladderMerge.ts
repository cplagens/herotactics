// Two squads of a ladder become one (GAME_DESIGN §6): a strong one, and a place in the army is free again.
import type { LadderDef } from "../story/types.ts";
import { formerOf, type LadderSquad, type LadderState, openRoles, pay, stepOf } from "./ladder.ts";
import { addDeeds } from "./ladderDeeds.ts";
import { putAway } from "./ladderGear.ts";
import { type Rules, unitDef } from "./rules.ts";

/** What a unit was at the beginning, and its rank today, from 1. */
export function originOf(rules: Rules, unit: string): { readonly first: string; readonly rank: number } {
  const former = formerOf(rules, unit);
  if (former === undefined) return { first: unit, rank: 1 };
  const { first, rank } = originOf(rules, former);
  return { first, rank: rank + 1 };
}

const roleOf = (rules: Rules, def: LadderDef, { faction }: LadderState, { unit }: LadderSquad): number =>
  def.armies[faction]?.indexOf(originOf(rules, unit).first) ?? -1;

/** Squads that can merge with somebody now, whether or not the purse is full enough. Empty or at least two. */
export function mergersOf(
  rules: Rules,
  def: LadderDef,
  state: LadderState,
  victories: number,
): readonly LadderSquad[] {
  const { merge } = def;
  if (!merge || !stepOf(def, state) || !openRoles(def, state, victories).includes(merge.role)) return [];
  const able = state.squads.filter(
    (squad) =>
      originOf(rules, squad.unit).rank >= merge.from && roleOf(rules, def, state, squad) !== merge.role,
  );
  return able.filter((squad) => able.some((other) => differ(rules, def, state, squad, other)));
}

/** Not "two of the same": that would be collecting instead of deciding. */
const differ = (rules: Rules, def: LadderDef, state: LadderState, one: LadderSquad, other: LadderSquad) =>
  roleOf(rules, def, state, one) !== roleOf(rules, def, state, other);

/** What two of them can become, empty if they cannot merge with each other. */
export function mergedForms(
  rules: Rules,
  def: LadderDef,
  state: LadderState,
  victories: number,
  ids: readonly string[],
): readonly string[] {
  const [one, other, ...more] = mergersOf(rules, def, state, victories).filter(({ id }) => ids.includes(id));
  if (!def.merge || !one || !other || more.length > 0 || !differ(rules, def, state, one, other)) return [];
  let forms: readonly string[] = [def.armies[state.faction]?.[def.merge.role] ?? []].flat();
  // Along the first talents, with a choice only at the end
  for (let rank = 1; rank < def.merge.to; rank++) {
    const [first] = forms;
    forms = first === undefined ? [] : (unitDef(rules, first).evolves?.to ?? []);
  }
  return forms;
}

/** Takes the place of the first one, with the higher level of the two. Its experience begins anew. */
export function merge(
  rules: Rules,
  def: LadderDef,
  state: LadderState,
  victories: number,
  ids: readonly string[],
  unit: string,
): LadderState {
  if (!def.merge || !mergedForms(rules, def, state, victories, ids).includes(unit))
    throw new Error(`"${ids.join('" and "')}" cannot become "${unit}" now`);
  const pair = state.squads.filter(({ id }) => ids.includes(id));
  const level = Math.max(...pair.map((squad) => squad.level ?? 0));
  const [first] = pair;
  return {
    ...putAway(state, ids),
    purse: pay(state, def.merge.cost, unit),
    squads: state.squads.flatMap((squad) => {
      if (!pair.includes(squad)) return [squad];
      if (squad !== first) return [];
      const { id, name } = squad;
      return [
        {
          ...{ id, unit, experience: 0, ...(level > 0 && { level }), ...(name !== undefined && { name }) },
          ...(pair.some(({ deeds }) => deeds) && { deeds: pair.map((one) => one.deeds).reduce(addDeeds) }),
        },
      ];
    }),
  };
}
