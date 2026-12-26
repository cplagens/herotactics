// The army of a ladder as it comes from storage: nothing about it is certain.
import type { Amounts, LadderDef } from "../story/types.ts";
import { challengeOf, type LadderSquad, type LadderState, stepsOf } from "./ladder.ts";
import { readDeeds } from "./ladderDeeds.ts";
import { readGear } from "./ladderGear.ts";
import { ordersOf } from "./ladderOrders.ts";
import { readWager } from "./ladderWager.ts";
import { otherWay } from "./ladderWays.ts";
import type { Rules } from "./rules.ts";
import { DIFFICULTIES } from "./state.ts";

/** From storage: null if it is not (or no longer) a state of this ladder. */
export function readLadder(rules: Rules, def: LadderDef, stored: unknown): LadderState | null {
  const state = stored as Partial<LadderState> | null;
  if (typeof state !== "object" || state === null || state.ladder !== def.id) return null;
  const { faction, difficulty, seed, won, fought, squads, purse, division } = state;
  const count = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
  if (typeof faction !== "string" || !Object.hasOwn(def.armies, faction)) return null;
  if (!difficulty || !DIFFICULTIES.includes(difficulty)) return null;
  if (!count(seed) || seed >= 2 ** 32 || !count(won) || !count(fought)) return null;
  if (division !== undefined && !(count(division) && (division === 0 || def.division))) return null;
  const place = division ? { division } : {};
  if (won > stepsOf(def, place).length) return null;
  // Before there was a purse, one joined for each battle: up to one for each step, whatever the limit is today
  if (!Array.isArray(squads) || squads.length > Math.max(def.limit, def.steps.length)) return null;
  if (purse !== undefined && !isPurse(purse)) return null;
  const ids = new Set(squads.map((squad: Partial<LadderSquad> | null) => squad?.id));
  const known = squads.every(
    (squad: Partial<LadderSquad> | null) =>
      /^a[1-9][0-9]?$/.test(squad?.id ?? "") &&
      squad !== null &&
      rules.units.some(({ id }) => id === squad.unit) &&
      count(squad.experience) &&
      (squad.level === undefined || (count(squad.level) && squad.level <= (def.levels?.most ?? 0))),
  );
  if (!known || ids.size < squads.length) return null;
  const next = challengeOf(def, state.challenge).id;
  const paid = purse ?? firstPurse(def, won, squads.length);
  const army: LadderState = {
    ...{ ladder: def.id, faction, difficulty, seed, ...place, won, fought },
    ...{
      purse: paid,
      challenge: next,
      squads: readDeeds(def, { faction, seed, fought, squads }),
      ...readGear(rules, def, squads, state.gear),
    },
    ...(ordersOf(rules, faction).some(({ id }) => id === state.order) && { order: state.order as string }),
  };
  const step = stepsOf(def, army)[won];
  const there = state.way && otherWay(def, army, step) ? { ...army, way: true as const } : army;
  return readWager(rules, def, there, state.wager);
}

const isPurse = (purse: unknown): purse is Amounts =>
  typeof purse === "object" &&
  purse !== null &&
  !Array.isArray(purse) &&
  Object.values(purse).every((amount) => Number.isSafeInteger(amount) && Number(amount) >= 0);

/** For an army from before there was a purse. Whoever was still to choose somebody for the next battle can pay for it. */
function firstPurse(def: LadderDef, won: number, squads: number): Amounts {
  if (squads > won) return {};
  return won === 0 ? def.start : (def.steps[won - 1]?.reward ?? {});
}
