// Every kind of unit comes in three ranks. A higher one is a unit of its own for the rules: "humans.guard",
// "humans.guard.2", "humans.guard.3".
import type { UnitAbilityDef, UnitDef } from "../../../src/story/types.ts";

/** Experience for the second and the third rank, counted from the one before. */
const EXPERIENCE = [90, 150];
/** Percent of the first rank. */
const HEALTH = [100, 122, 148];
const ATTACK = [100, 115, 132];
export const RANKS = [1, 2, 3] as const;

type Kind = Omit<UnitDef, "evolves" | "abilities"> & {
  /** From the beginning. */
  readonly ability?: UnitAbilityDef;
  /** From the second rank on. */
  readonly later?: UnitAbilityDef;
};

export const rankId = (id: string, rank: number): string => (rank === 1 ? id : `${id}.${rank}`);

export function ranks({ ability, later, ...kind }: Kind): UnitDef[] {
  return RANKS.map((rank) => {
    const abilities = [...(ability ? [ability] : []), ...(later && rank > 1 ? [later] : [])];
    const experience = EXPERIENCE[rank - 1];
    const part = (value: number, percent: number | undefined) => Math.round((value * (percent ?? 100)) / 100);
    return {
      ...kind,
      id: rankId(kind.id, rank),
      health: part(kind.health, HEALTH[rank - 1]),
      attack: part(kind.attack, ATTACK[rank - 1]),
      armour: kind.armour + (rank === 3 ? 1 : 0),
      ...(abilities.length > 0 && { abilities }),
      ...(experience && { evolves: { to: [rankId(kind.id, rank + 1)], experience } }),
    };
  });
}
