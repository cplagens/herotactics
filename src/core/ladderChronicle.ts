// What earlier armies of a ladder have achieved (GAME_DESIGN §6): written down when the player lets an army go, so that a
// new beginning takes nothing away, and every faction has something to beat.
import type { LadderDef } from "../story/types.ts";
import type { LadderSquad, LadderState } from "./ladder.ts";
import { areDeeds, type Deeds } from "./ladderDeeds.ts";
import type { Rules } from "./rules.ts";
import { DIFFICULTIES, type Difficulty, type FactionId } from "./state.ts";

export type Hero = {
  readonly unit: string;
  /** Position in the names of the faction, missing = none. */
  readonly name?: number;
  readonly deeds: Deeds;
};
export type PastArmy = {
  readonly faction: FactionId;
  readonly difficulty: Difficulty;
  readonly division: number;
  /** Battles won in the series, or in that division. */
  readonly won: number;
  /** The day it was let go, see platform/today.ts. */
  readonly day: number;
  /** Who has done most, the first the most. */
  readonly heroes: readonly Hero[];
};

const HEROES = 3;
/** Of all factions together. Enough to look back on, and little enough to keep. */
const MOST = 24;

/** All victories of an army, over the series and all divisions. */
export function victoriesOf(
  def: LadderDef,
  { division = 0, won }: Pick<PastArmy, "won"> & { readonly division?: number },
): number {
  if (division === 0) return won;
  return def.steps.length + (division - 1) * (def.division?.steps.length ?? 0) + won;
}

function heroesOf(squads: readonly LadderSquad[]): Hero[] {
  return squads
    .flatMap(({ unit, name, deeds }) => (deeds ? [{ unit, ...(name !== undefined && { name }), deeds }] : []))
    .filter(({ deeds }) => deeds.damage > 0)
    .sort((a, b) => b.deeds.damage - a.deeds.damage)
    .slice(0, HEROES);
}

/** An army without a victory leaves nothing behind. The farthest first, and of equals the later one. */
export function writeDown(
  def: LadderDef,
  chronicle: readonly PastArmy[],
  { faction, difficulty, division = 0, won, squads }: LadderState,
  day: number,
): readonly PastArmy[] {
  const army = { faction, difficulty, division, won, day, heroes: heroesOf(squads) };
  if (victoriesOf(def, army) === 0) return chronicle;
  const sorted = [army, ...chronicle].sort((a, b) => victoriesOf(def, b) - victoriesOf(def, a));
  if (sorted.length <= MOST) return sorted;
  // The farthest army of each faction stays, however many others were better
  const firsts = new Set(Object.keys(def.armies).map((id) => sorted.find((one) => one.faction === id)));
  const goes = sorted.findLastIndex((one) => !firsts.has(one));
  return sorted.filter((_, index) => index !== goes);
}

/** The farthest army of a faction, null if there is none. */
export const farthestOf = (chronicle: readonly PastArmy[], faction: FactionId): PastArmy | null =>
  chronicle.find((army) => army.faction === faction) ?? null;

/** From storage: whatever does not fit is left out, the rest stays. */
export function readChronicle(rules: Rules, def: LadderDef, stored: unknown): readonly PastArmy[] {
  if (!Array.isArray(stored)) return [];
  const count = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
  const isHero = (hero: Partial<Hero> | null) =>
    typeof hero === "object" &&
    hero !== null &&
    rules.units.some(({ id }) => id === hero.unit) &&
    (hero.name === undefined || count(hero.name)) &&
    areDeeds(hero.deeds);
  return (stored as readonly (Partial<PastArmy> | null)[]).flatMap((army) => {
    if (typeof army !== "object" || army === null) return [];
    const { faction, difficulty, division, won, day, heroes } = army;
    if (typeof faction !== "string" || !Object.hasOwn(def.armies, faction)) return [];
    if (!difficulty || !DIFFICULTIES.includes(difficulty)) return [];
    if (!count(division) || !count(won) || !count(day) || !Array.isArray(heroes)) return [];
    return [{ faction, difficulty, division, won, day, heroes: heroes.filter(isHero) }];
  });
}
