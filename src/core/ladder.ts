// A series of battles with an army that grows (GAME_DESIGN §6): victories fill a purse, and before each battle the player
// decides whether somebody new joins or somebody experienced rises. The battles themselves know nothing of it.
import type { Amounts, LadderChallengeDef, LadderDef, LadderStepDef } from "../story/types.ts";
import type { BattleState } from "./battle/state.ts";
import { type Rules, unitDef } from "./rules.ts";
import { DIFFICULTIES, type Difficulty, type FactionId } from "./state.ts";
import { canPay, minus, sumOf } from "./world/economy.ts";

export type LadderSquad = {
  readonly id: string;
  readonly unit: string;
  readonly experience: number;
  /** Beyond the highest rank, missing = 0. */
  readonly level?: number;
};

/** Plain JSON: what is kept between two battles. */
export type LadderState = {
  readonly ladder: string;
  readonly faction: FactionId;
  readonly difficulty: Difficulty;
  /** Unsigned 32-bit integer: decides who the enemies are. */
  readonly seed: number;
  /** Missing = 0: still in the series itself. Then the divisions, from 1, without an end. */
  readonly division?: number;
  /** Battles won, in a division only those of this one. */
  readonly won: number;
  /** All battles, so that no two go the same way. */
  readonly fought: number;
  readonly purse: Amounts;
  /** For the next battle, by id. */
  readonly challenge: string;
  readonly squads: readonly LadderSquad[];
};

/** What became of the army in a battle, in the order of the army. */
export type LadderReport = {
  readonly won: boolean;
  readonly earned: Amounts;
  readonly squads: readonly {
    readonly id: string;
    readonly unit: string;
    readonly learned: number;
    /** Since this battle it has the experience to rise, or for the next level. */
    readonly ready: boolean;
  }[];
};

export const findLadder = (rules: Pick<Rules, "ladders">, id: string): LadderDef | null =>
  rules.ladders?.find((ladder) => ladder.id === id) ?? null;

export function startLadder(
  def: LadderDef,
  { faction, difficulty, seed }: Pick<LadderState, "faction" | "difficulty" | "seed">,
): LadderState {
  if (!def.armies[faction]) throw new Error(`"${faction}" has no army`);
  const begin = { won: 0, fought: 0, purse: def.start, challenge: usual(def).id, squads: [] };
  return { ladder: def.id, faction, difficulty, seed, ...begin };
}

type Place = Pick<LadderState, "won" | "division">;

/** The battles of the series, or of a division. */
export const stepsOf = (def: LadderDef, { division = 0 }: Pick<LadderState, "division">) =>
  division > 0 ? (def.division?.steps ?? []) : def.steps;

/** The next battle, null after the last one. */
export const stepOf = (def: LadderDef, state: Place): LadderStepDef | null =>
  stepsOf(def, state)[state.won] ?? null;

/** After the last battle: the same army against stronger enemies. */
export function nextDivision(def: LadderDef, state: LadderState): LadderState {
  if (!def.division || stepOf(def, state)) throw new Error("There is no next division now");
  return { ...state, division: (state.division ?? 0) + 1, won: 0, challenge: usual(def).id };
}

export function usual(def: LadderDef): LadderChallengeDef {
  const [first] = def.challenges;
  if (!first) throw new Error(`"${def.id}" has no challenge`);
  return first;
}

export const challengeOf = (def: LadderDef, id: unknown): LadderChallengeDef =>
  def.challenges.find((challenge) => challenge.id === id) ?? usual(def);

/** What a victory in the next battle brings. */
export function rewardOf(def: LadderDef, state: Place, id: string): Amounts {
  const { reward } = challengeOf(def, id);
  return Object.fromEntries(
    Object.entries(stepOf(def, state)?.reward ?? {}).map(([resource, amount]) => [
      resource,
      Math.floor((amount * reward) / 100),
    ]),
  );
}

/** Units that can join now, whether or not the purse is full enough. `victories`: over all games, not only this one. */
export function recruitsOf(def: LadderDef, state: LadderState, victories: number): readonly string[] {
  if (state.squads.length >= def.limit || !stepOf(def, state)) return [];
  const army = def.armies[state.faction] ?? [];
  return openRoles(def, state, victories).flatMap((role) => army[role] ?? []);
}

/** Roles that this game has got to, whether or not there is room for anybody. */
export function openRoles(def: LadderDef, state: LadderState, victories: number): readonly number[] {
  // In a division all battles of the series lie behind
  const battle = (state.division ?? 0) > 0 ? def.steps.length : state.won + 1;
  const more = (def.unlocks ?? []).filter(({ wins, from }) => wins <= victories && from <= battle);
  const joins = def.steps.slice(0, battle).flatMap((step) => step.joins);
  return [...new Set([...joins, ...more.map(({ role }) => role)])];
}

/** The army of a faction by what can be recruited after so many victories, and what is still to come. */
export function rosterOf(
  def: LadderDef,
  faction: FactionId,
  victories: number,
): { readonly open: readonly string[]; readonly locked: readonly { unit: string; wins: number }[] } {
  const army = def.armies[faction] ?? [];
  const winsFor = (role: number) => def.unlocks?.find((unlock) => unlock.role === role)?.wins ?? 0;
  const all = army.map((unit, role) => ({ unit, wins: winsFor(role) }));
  return {
    open: all.filter(({ wins }) => wins <= victories).map(({ unit }) => unit),
    locked: all.filter(({ wins }) => wins > victories).sort((a, b) => a.wins - b.wins),
  };
}

export const costOf = (rules: Rules, unit: string): Amounts => unitDef(rules, unit).cost ?? {};

export function pay({ purse }: LadderState, cost: Amounts, what: string): Amounts {
  if (!canPay(purse, cost)) throw new Error(`Too little for "${what}"`);
  return sumOf(purse, minus(cost));
}

/** Somebody may have left: the first number that nobody has. */
function freeId({ squads }: LadderState): string {
  const taken = new Set(squads.map(({ id }) => id));
  let number = 1;
  while (taken.has(`a${number}`)) number++;
  return `a${number}`;
}

export function recruit(
  rules: Rules,
  def: LadderDef,
  state: LadderState,
  unit: string,
  victories: number,
): LadderState {
  if (!recruitsOf(def, state, victories).includes(unit)) throw new Error(`"${unit}" cannot join now`);
  const squad = { id: freeId(state), unit, experience: 0 };
  return { ...state, purse: pay(state, costOf(rules, unit), unit), squads: [...state.squads, squad] };
}

/** What a squad can become now, whether or not the purse is full enough. */
export function risesOf(rules: Rules, { unit, experience }: LadderSquad): readonly string[] {
  const { evolves } = unitDef(rules, unit);
  return evolves && experience >= evolves.experience ? evolves.to : [];
}

export function rise(rules: Rules, state: LadderState, id: string, unit: string): LadderState {
  const squad = state.squads.find((one) => one.id === id);
  if (!squad || !risesOf(rules, squad).includes(unit)) throw new Error(`"${id}" cannot become "${unit}" now`);
  // What it has learned beyond that counts for the next rank: waiting costs nothing
  const experience = squad.experience - (unitDef(rules, squad.unit).evolves?.experience ?? 0);
  const purse = pay(state, costOf(rules, unit), unit);
  return {
    ...state,
    purse,
    squads: state.squads.map((one) => (one === squad ? { ...one, unit, experience } : one)),
  };
}

/** Experience for the next rank, on the highest one for the next level. Null: nothing is left to learn. */
export function neededBy(rules: Rules, def: LadderDef, { unit, level = 0 }: LadderSquad): number | null {
  const { evolves } = unitDef(rules, unit);
  if (evolves) return evolves.experience;
  return def.levels && level < def.levels.most ? def.levels.experience : null;
}

/** Whether a squad has learned enough for the next level, whether or not the purse is full enough. */
export function canTrain(rules: Rules, def: LadderDef, squad: LadderSquad): boolean {
  const needed = neededBy(rules, def, squad);
  return !unitDef(rules, squad.unit).evolves && needed !== null && squad.experience >= needed;
}

export function train(rules: Rules, def: LadderDef, state: LadderState, id: string): LadderState {
  const squad = state.squads.find((one) => one.id === id);
  if (!def.levels || !squad || !canTrain(rules, def, squad)) throw new Error(`"${id}" cannot train now`);
  const { cost, experience } = def.levels;
  const trained = { ...squad, experience: squad.experience - experience, level: (squad.level ?? 0) + 1 };
  return {
    ...state,
    purse: pay(state, cost, id),
    squads: state.squads.map((one) => (one === squad ? trained : one)),
  };
}

/** What comes back when somebody leaves: a part of everything that was paid for them, rounded down. */
export function refundOf(rules: Rules, def: LadderDef, { unit, level = 0 }: LadderSquad): Amounts {
  let paid: Amounts = {};
  for (let one: string | undefined = unit; one !== undefined; one = formerOf(rules, one))
    paid = sumOf(paid, costOf(rules, one));
  for (let now = 0; now < level; now++) paid = sumOf(paid, def.levels?.cost ?? {});
  const part = (amount: number) => Math.floor((amount * (def.refund ?? 0)) / 100);
  return Object.fromEntries(Object.entries(paid).map(([resource, amount]) => [resource, part(amount)]));
}

/** What a unit was one rank before, undefined on the first one. */
export const formerOf = (rules: Rules, unit: string): string | undefined =>
  rules.units.find(({ evolves }) => evolves?.to.includes(unit))?.id;

/** Not the last one: what comes back might be too little for anybody else. */
export const canDismiss = (def: LadderDef, state: LadderState): boolean =>
  def.refund !== undefined && state.squads.length > 1 && stepOf(def, state) !== null;

export function dismiss(rules: Rules, def: LadderDef, state: LadderState, id: string): LadderState {
  const squad = state.squads.find((one) => one.id === id);
  if (!squad || !canDismiss(def, state)) throw new Error(`"${id}" cannot leave now`);
  return {
    ...state,
    purse: sumOf(state.purse, refundOf(rules, def, squad)),
    squads: state.squads.filter((one) => one !== squad),
  };
}

/** What a level is worth: the shield with which each battle begins. */
export const shieldOf = (def: LadderDef, level: number): number => level * (def.levels?.shield ?? 0);

/** Everyone recovers. After a victory only those who are still standing learn. The next battle is a usual one again. */
export function afterBattle(
  rules: Rules,
  def: LadderDef,
  state: LadderState,
  battle: BattleState,
): { readonly state: LadderState; readonly report: LadderReport } {
  if (!battle.winner) throw new Error("The battle is not decided");
  const won = battle.winner === "attacker";
  const stood = new Set(battle.squads.filter(({ health }) => health > 0).map(({ id }) => id));
  const after = state.squads.map((squad) => {
    const learned = won ? (stood.has(squad.id) ? def.experience.victory : 0) : def.experience.defeat;
    const needed = neededBy(rules, def, squad);
    if (needed === null) return { squad: { ...squad, experience: 0 }, learned: 0, ready: false };
    const experience = squad.experience + learned;
    const ready = experience >= needed && squad.experience < needed;
    return { squad: { ...squad, experience }, learned, ready };
  });
  const earned = won ? rewardOf(def, state, state.challenge) : def.consolation;
  return {
    state: {
      ...state,
      won: state.won + (won ? 1 : 0),
      fought: state.fought + 1,
      purse: sumOf(state.purse, earned),
      challenge: usual(def).id,
      squads: after.map(({ squad }) => squad),
    },
    report: {
      won,
      earned,
      squads: after.map(({ squad: { id, unit }, learned, ready }) => ({ id, unit, learned, ready })),
    },
  };
}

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
  return {
    ...{ ladder: def.id, faction, difficulty, seed, ...place, won, fought },
    ...{ purse: paid, challenge: next, squads },
  };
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
