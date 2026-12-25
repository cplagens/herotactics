// Every kind of unit comes in three ranks, and with each new one the player chooses between two talents. Every form is a
// unit of its own for the rules: "humans.guard", "humans.guard.2" or "humans.guard.2.brawn", and so on. Enemies always
// come in the first form of a rank.
import type { UnitAbilityDef, UnitDef } from "../../../src/story/types.ts";

/** Experience for the second and the third rank, counted from the one before. */
const EXPERIENCE = [90, 150];
/** What it costs to rise to the second and to the third rank. */
const PRICE = [4, 8];

type Form = {
  /** After the id of the kind. Permanent, like every id. */
  readonly end: string;
  readonly rank: 1 | 2 | 3;
  readonly to: readonly string[];
  /** Percent of the first rank. */
  readonly health: number;
  readonly attack: number;
  readonly armour?: number;
  readonly speed?: number;
  readonly initiative?: number;
  /** Has the ability of the second rank. */
  readonly skilled?: true;
  readonly talent?: string;
};

export const FORMS: readonly Form[] = [
  { end: "", rank: 1, to: [".2", ".2.brawn"], health: 100, attack: 100 },
  // Its talent depends on whether the kind has an ability to learn
  { end: ".2", rank: 2, to: [".3", ".3.haste"], health: 122, attack: 115, skilled: true },
  { end: ".2.brawn", rank: 2, to: [".3.brawn", ".3.brawn.haste"], health: 114, attack: 132, talent: "brawn" },
  { end: ".3", rank: 3, to: [], health: 148, attack: 132, armour: 1, skilled: true, talent: "bulwark" },
  {
    ...{ end: ".3.haste", rank: 3, to: [], health: 134, attack: 132, skilled: true, talent: "haste" },
    ...{ speed: 1, initiative: 3 },
  },
  { end: ".3.brawn", rank: 3, to: [], health: 140, attack: 150, armour: 1, talent: "bulwark" },
  {
    ...{ end: ".3.brawn.haste", rank: 3, to: [], health: 126, attack: 150, talent: "haste" },
    ...{ speed: 1, initiative: 3 },
  },
];

type Kind = Omit<UnitDef, "evolves" | "abilities" | "cost" | "talent"> & {
  /** From the beginning. */
  readonly ability?: UnitAbilityDef;
  /** From the second rank on, for whoever chooses it. */
  readonly later?: UnitAbilityDef;
};

export function ranks({ ability, later, ...kind }: Kind): UnitDef[] {
  return FORMS.map(({ end, rank, to, skilled, ...form }) => {
    const abilities = [...(ability ? [ability] : []), ...(later && skilled ? [later] : [])];
    const experience = EXPERIENCE[rank - 1];
    const price = PRICE[rank - 2];
    const talent = form.talent ?? (rank === 1 ? undefined : later ? "arts" : "stamina");
    const part = (value: number, percent: number) => Math.round((value * percent) / 100);
    return {
      ...kind,
      id: kind.id + end,
      health: part(kind.health, form.health),
      attack: part(kind.attack, form.attack),
      armour: kind.armour + (form.armour ?? 0),
      speed: kind.speed + (form.speed ?? 0),
      initiative: kind.initiative + (form.initiative ?? 0),
      ...(abilities.length > 0 && { abilities }),
      ...(price && { cost: { gems: price } }),
      ...(talent && { talent }),
      ...(experience && { evolves: { to: to.map((next) => kind.id + next), experience } }),
    };
  });
}
