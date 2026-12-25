// A series of battles with an army that grows (GAME_DESIGN §6): victories fill a purse, and before each battle the player
// decides whether somebody new joins or somebody experienced rises. The battles themselves know nothing of it.
import type { Amounts, LadderChallengeDef, LadderDef, LadderStepDef } from "../story/types.ts";
import { drawBoard, turned } from "./battle/board.ts";
import { type BattleState, type Placement, startBattle } from "./battle/state.ts";
import { type FieldMap, readMap, readObstacles } from "./map.ts";
import { createRng, seedRng } from "./rng.ts";
import { type Rules, unitDef } from "./rules.ts";
import { DIFFICULTIES, type Difficulty, type FactionId, type GameState } from "./state.ts";
import { deploy } from "./world/deploy.ts";
import { canPay, minus, sumOf } from "./world/economy.ts";

export type LadderSquad = { readonly id: string; readonly unit: string; readonly experience: number };

/** Plain JSON: what is kept between two battles. */
export type LadderState = {
  readonly ladder: string;
  readonly faction: FactionId;
  readonly difficulty: Difficulty;
  /** Unsigned 32-bit integer: decides who the enemies are. */
  readonly seed: number;
  /** Battles won. */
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
    /** Since this battle it has the experience to rise. */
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

/** The next battle, null after the last one. */
export const stepOf = (def: LadderDef, { won }: Pick<LadderState, "won">): LadderStepDef | null =>
  def.steps[won] ?? null;

function usual(def: LadderDef): LadderChallengeDef {
  const [first] = def.challenges;
  if (!first) throw new Error(`"${def.id}" has no challenge`);
  return first;
}

const challengeOf = (def: LadderDef, id: unknown): LadderChallengeDef =>
  def.challenges.find((challenge) => challenge.id === id) ?? usual(def);

const raisedBy = ({ raised }: LadderChallengeDef, step: LadderStepDef | null): number =>
  Math.floor(((step?.foes.length ?? 0) * raised) / 100);

/** What can be chosen for the next battle: the usual one, and those that change it. */
export const challengesOf = (def: LadderDef, state: LadderState): readonly LadderChallengeDef[] =>
  def.challenges.filter((one) => one === usual(def) || raisedBy(one, stepOf(def, state)) > 0);

export function challenge(def: LadderDef, state: LadderState, id: string): LadderState {
  if (!challengesOf(def, state).some((one) => one.id === id)) throw new Error(`No challenge "${id}" now`);
  return { ...state, challenge: id };
}

/** What a victory in the next battle brings. */
export function rewardOf(def: LadderDef, state: Pick<LadderState, "won">, id: string): Amounts {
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
  const more = (def.unlocks ?? []).filter(({ wins, from }) => wins <= victories && from <= state.won + 1);
  const joins = def.steps.slice(0, state.won + 1).flatMap((step) => step.joins);
  const roles = new Set([...joins, ...more.map(({ role }) => role)]);
  return [...roles].flatMap((role) => army[role] ?? []);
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

function pay(rules: Rules, { purse }: LadderState, unit: string): Amounts {
  const cost = costOf(rules, unit);
  if (!canPay(purse, cost)) throw new Error(`Too little for "${unit}"`);
  return sumOf(purse, minus(cost));
}

export function recruit(
  rules: Rules,
  def: LadderDef,
  state: LadderState,
  unit: string,
  victories: number,
): LadderState {
  if (!recruitsOf(def, state, victories).includes(unit)) throw new Error(`"${unit}" cannot join now`);
  const squad = { id: `a${state.squads.length + 1}`, unit, experience: 0 };
  return { ...state, purse: pay(rules, state, unit), squads: [...state.squads, squad] };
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
  const purse = pay(rules, state, unit);
  return {
    ...state,
    purse,
    squads: state.squads.map((one) => (one === squad ? { ...one, unit, experience } : one)),
  };
}

/** All others in turn, in an order that differs from game to game. */
export function foeOf(def: LadderDef, { faction, seed, won }: LadderState): FactionId {
  const others = Object.keys(def.armies).filter((id) => id !== faction);
  const order = createRng(seedRng(seed, "foes")).shuffled(others);
  const foe = order[won % order.length];
  if (!foe) throw new Error("A ladder needs two armies");
  return foe;
}

export function foesOf(rules: Rules, def: LadderDef, state: LadderState): readonly string[] {
  const army = def.armies[foeOf(def, state)] ?? [];
  const foes = (stepOf(def, state)?.foes ?? []).map(({ role, rank }) => {
    return { rank, unit: unitOf(rules, army[role], rank) };
  });
  let raised = raisedBy(challengeOf(def, state.challenge), stepOf(def, state));
  // The lowest first: they have somewhere to go
  for (const foe of foes.toSorted((a, b) => a.rank - b.rank)) {
    const [next] = unitDef(rules, foe.unit).evolves?.to ?? [];
    if (raised <= 0 || !next) continue;
    foe.unit = next;
    raised--;
  }
  return foes.map(({ unit }) => unit);
}

/** What a unit becomes at a rank. */
function unitOf(rules: Rules, first: string | undefined, rank: number): string {
  if (first === undefined) throw new Error("An army lacks a role");
  let unit = first;
  for (let now = 1; now < rank; now++) {
    const [next] = unitDef(rules, unit).evolves?.to ?? [];
    if (!next) throw new Error(`"${first}" has no rank ${rank}`);
    unit = next;
  }
  return unit;
}

type Fresh = Parameters<typeof deploy>[3];

/** `facing`: where the enemies stand. */
function groundOf(rules: Rules, place: string | undefined, { seed, fought }: LadderState) {
  const def = rules.boards?.find(({ id }) => id === place);
  if (def) {
    // After a defeat another one, but whoever leaves a battle halfway finds the same again
    const drawn = drawBoard(rules, def, createRng(seedRng(seed, `ground ${fought}`)).int(2 ** 32));
    // As if they came from the left as well, then turned: so equal armies stand equally
    const facing = (free: FieldMap, army: Fresh): Placement[] =>
      deploy(rules, free, "attacker", army).map((one) => ({ ...one, hex: turned(def, one.hex) }));
    return { ...drawn, facing };
  }
  const map = rules.maps.find(({ id }) => id === place);
  if (!map) throw new Error(`Unknown map "${place}"`);
  const facing = (free: FieldMap, army: Fresh) => deploy(rules, free, "defender", army);
  return { board: readMap(map), obstacles: readObstacles(map), facing };
}

export function ladderBattle(rules: Rules, def: LadderDef, state: LadderState): GameState {
  const step = stepOf(def, state);
  const { board, obstacles, facing } = groundOf(rules, step?.map, state);
  const free = new Map([...board].filter(([key]) => !Object.hasOwn(obstacles, key)));
  const foe = foeOf(def, state);
  const fresh = (units: readonly { readonly id: string; readonly unit: string }[]) =>
    units.map(({ id, unit }) => ({ id, unit, health: unitDef(rules, unit).health }));
  const foes = foesOf(rules, def, state).map((unit, index) => ({ id: `d${index + 1}`, unit }));
  const battle = startBattle(rules, {
    board,
    obstacles,
    sides: {
      attacker: { faction: state.faction, squads: deploy(rules, free, "attacker", fresh(state.squads)) },
      defender: { faction: foe, squads: facing(free, fresh(foes)) },
    },
  });
  const seed = createRng(seedRng(state.seed, `battle ${state.fought}`)).int(2 ** 32);
  return {
    story: rules.id,
    controllers: { [state.faction]: "human", [foe]: "ai" },
    difficulty: { battle: state.difficulty, world: "normal" },
    random: seedRng(seed, "game"),
    world: null,
    battle,
  };
}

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
    const { evolves } = unitDef(rules, squad.unit);
    // Nothing is left to learn on the highest rank
    if (!evolves) return { squad: { ...squad, experience: 0 }, learned: 0, ready: false };
    const experience = squad.experience + learned;
    const ready = experience >= evolves.experience && squad.experience < evolves.experience;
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
  const { faction, difficulty, seed, won, fought, squads, purse } = state;
  const count = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
  if (typeof faction !== "string" || !Object.hasOwn(def.armies, faction)) return null;
  if (!difficulty || !DIFFICULTIES.includes(difficulty)) return null;
  if (!count(seed) || seed >= 2 ** 32 || !count(won) || won > def.steps.length || !count(fought)) return null;
  // Before there was a purse, one joined for each battle: up to one for each step, whatever the limit is today
  if (!Array.isArray(squads) || squads.length > Math.max(def.limit, def.steps.length)) return null;
  if (purse !== undefined && !isPurse(purse)) return null;
  const known = squads.every(
    (squad: Partial<LadderSquad> | null, index) =>
      squad?.id === `a${index + 1}` &&
      rules.units.some(({ id }) => id === squad.unit) &&
      count(squad.experience),
  );
  if (!known) return null;
  const next = challengeOf(def, state.challenge).id;
  const paid = purse ?? firstPurse(def, won, squads.length);
  return { ladder: def.id, faction, difficulty, seed, won, fought, purse: paid, challenge: next, squads };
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
