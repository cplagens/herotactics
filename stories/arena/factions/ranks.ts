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
  /** The third talent of the third rank: what it is worth depends on what the kind can do. */
  readonly master?: true;
  readonly talent?: string;
};

const BRAWNY = [".3.brawn", ".3.brawn.haste", ".3.brawn.mastery"];

export const FORMS: readonly Form[] = [
  { end: "", rank: 1, to: [".2", ".2.brawn"], health: 100, attack: 100 },
  // Its talent depends on whether the kind has an ability to learn
  { end: ".2", rank: 2, to: [".3", ".3.haste", ".3.mastery"], health: 122, attack: 115, skilled: true },
  { end: ".2.brawn", rank: 2, to: BRAWNY, health: 114, attack: 132, talent: "brawn" },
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
  { end: ".3.mastery", rank: 3, to: [], health: 134, attack: 132, skilled: true, master: true },
  { end: ".3.brawn.mastery", rank: 3, to: [], health: 126, attack: 150, master: true },
];

/** Everything an ability does, a good deal better: a third more, one hex further, and sooner again. */
function mastered({ reload = 0, ...ability }: UnitAbilityDef): UnitAbilityDef {
  const more = (value: number) => Math.round((value * 130) / 100);
  const better = {
    ...ability,
    ...("amount" in ability && { amount: more(ability.amount) }),
    ...("harm" in ability && { harm: more(ability.harm) }),
    ...("attack" in ability && { attack: more(ability.attack) }),
    ...("distance" in ability && { distance: ability.distance + 1 }),
  } as UnitAbilityDef;
  return reload > 1 ? { ...better, reload: reload - 1 } : better;
}

type Kind = Omit<UnitDef, "evolves" | "abilities" | "cost" | "talent"> & {
  /** From the beginning. */
  readonly ability?: UnitAbilityDef;
  /** From the second rank on, for whoever chooses it. */
  readonly later?: UnitAbilityDef;
};

type Mastery = {
  readonly talent: string;
  readonly abilities: readonly UnitAbilityDef[];
  readonly range?: number;
  /** More percent of the first rank. */
  readonly attack?: number;
};

/** Whoever preferred might learns the craft after all. Whoever has nothing to learn shoots further or hits harder. */
function masteryOf(
  { range }: Pick<Kind, "range">,
  known: readonly UnitAbilityDef[],
  later: UnitAbilityDef | undefined,
): Mastery {
  if (later && !known.includes(later)) return { talent: "arts", abilities: [...known, later] };
  if (known.length > 0) return { talent: "mastery", abilities: known.map(mastered) };
  return range > 1
    ? { talent: "farsight", abilities: [], range: 1 }
    : { talent: "frenzy", abilities: [], attack: 20 };
}

export function ranks({ ability, later, ...kind }: Kind): UnitDef[] {
  return FORMS.map(({ end, rank, to, skilled, master, ...form }) => {
    const known = [...(ability ? [ability] : []), ...(later && skilled ? [later] : [])];
    const mastery = master && masteryOf(kind, known, later);
    const abilities = mastery?.abilities ?? known;
    const experience = EXPERIENCE[rank - 1];
    const price = PRICE[rank - 2];
    const talent = mastery?.talent ?? form.talent ?? (rank === 1 ? undefined : later ? "arts" : "stamina");
    const part = (value: number, percent: number) => Math.round((value * percent) / 100);
    return {
      ...kind,
      id: kind.id + end,
      health: part(kind.health, form.health),
      attack: part(kind.attack, form.attack + (mastery?.attack ?? 0)),
      range: kind.range + (mastery?.range ?? 0),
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
