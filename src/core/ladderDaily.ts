// The battle of the day (GAME_DESIGN §6): the date draws a free battle, so everybody in the world has the same one. As
// often as one likes, the best result counts. Nothing is sent anywhere: whoever wants to compare passes on a text.
import type { LadderDef } from "../story/types.ts";
import { everybody } from "./battle/reserves.ts";
import { type BattleState, isStanding, type Side } from "./battle/state.ts";
import { type FreeChoice, freeBattle, freeLaws, freePlaces } from "./ladderFree.ts";
import { createRng, seedRng } from "./rng.ts";
import { type Rules, unitDef } from "./rules.ts";
import type { GameState } from "./state.ts";

export type DailyResult = {
  readonly won: boolean;
  readonly rounds: number;
  /** Own squads still standing, and how many there were. */
  readonly left: number;
  readonly all: number;
  /** Percent of the health that the whole army had. */
  readonly health: number;
};
/** What the device remembers. Days are counted from a fixed one, so that yesterday is one less. */
export type DailyRecord = {
  readonly day: number;
  readonly tries: number;
  readonly best: DailyResult | null;
  /** Days in a row with a victory, up to `wonOn`. */
  readonly streak: number;
  readonly wonOn: number;
};
const NOTHING: DailyRecord = { day: 0, tries: 0, best: null, streak: 0, wonOn: 0 };

/** Always against the same strength, or results could not be compared. */
export function dailyChoice(rules: Rules, def: LadderDef, day: number): FreeChoice {
  const rng = createRng(seedRng(day, "daily"));
  const [own, other] = rng.shuffled(Object.keys(def.armies));
  const size = def.free?.[rng.int(def.free.length)]?.id;
  if (own === undefined || other === undefined || size === undefined)
    throw new Error(`"${def.id}" has no battle of the day`);
  const place = rng.pick(freePlaces(def));
  // A usual day is one of them
  const laws = freeLaws(rules, def);
  const law = laws[rng.int(laws.length + 1)]?.id;
  return { own, other, size, place, opponent: "normal", ...(law !== undefined && { law }) };
}

/** Also luck is the same: the same moves lead to the same end. */
export const dailyBattle = (rules: Rules, def: LadderDef, day: number): GameState =>
  freeBattle(rules, def, dailyChoice(rules, def, day), day);

export function resultOf(rules: Rules, battle: BattleState, side: Side): DailyResult {
  const { winner, round } = battle;
  const own = everybody(battle).filter((squad) => squad.side === side);
  const whole = own.reduce((sum, { unit }) => sum + unitDef(rules, unit).health, 0);
  const now = own.reduce((sum, { health }) => sum + health, 0);
  return {
    ...{ won: winner === side, rounds: round, left: own.filter(isStanding).length, all: own.length },
    health: Math.floor((now * 100) / whole),
  };
}

/** One for the victory, one more if at least half of the army still stands, and the third if it has half of its health. */
export function starsOf({ won, left, all, health }: DailyResult): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  if (left * 2 < all) return 1;
  return health >= 50 ? 3 : 2;
}

/** A victory before a defeat, then more health, then fewer rounds. */
export function isBetter(one: DailyResult, than: DailyResult): boolean {
  if (one.won !== than.won) return one.won;
  if (one.health !== than.health) return one.health > than.health;
  return one.rounds < than.rounds;
}

/** What counts on this day: results of another one do not, and a missed day ends the streak. */
export function recordOn(record: DailyRecord, day: number): DailyRecord {
  const streak = record.wonOn === day || record.wonOn === day - 1 ? record.streak : 0;
  return record.day === day ? { ...record, streak } : { ...record, day, tries: 0, best: null, streak };
}

export function addResult(before: DailyRecord, day: number, result: DailyResult): DailyRecord {
  const record = recordOn(before, day);
  const first = result.won && record.wonOn !== day;
  return {
    day,
    tries: record.tries + 1,
    best: record.best && !isBetter(result, record.best) ? record.best : result,
    streak: record.streak + (first ? 1 : 0),
    wonOn: first ? day : record.wonOn,
  };
}

/** From a setting of the device, which may be old or broken: then it begins anew. */
export function readRecord(stored: unknown): DailyRecord {
  const { day, tries, best, streak, wonOn } = (stored ?? {}) as Record<string, unknown>;
  const numbers = [day, tries, streak, wonOn];
  if (!numbers.every((one) => Number.isSafeInteger(one) && (one as number) >= 0)) return NOTHING;
  const result = best === null || best === undefined ? null : readResult(best);
  if (!result && best) return NOTHING;
  return { day, tries, best: result, streak, wonOn } as DailyRecord;
}

/** More than a hundred of anything has never happened in a battle, except rounds. */
const LIMITS = { rounds: 9999, left: 100, all: 100, health: 100 };

/** From the device or from an address. Null if it is no result. */
export function readResult(stored: unknown): DailyResult | null {
  const { won, rounds, left, all, health } = (stored ?? {}) as Partial<DailyResult>;
  if (typeof won !== "boolean") return null;
  const values = { rounds, left, all, health } as Omit<DailyResult, "won">;
  const fits = (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).every(
    (name) => Number.isSafeInteger(values[name]) && values[name] >= 0 && values[name] <= LIMITS[name],
  );
  return fits && values.left <= values.all ? { won, ...values } : null;
}
