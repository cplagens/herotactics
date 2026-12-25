// A series of battles with an army that grows (GAME_DESIGN §6): one squad joins before each of them, and whoever is still
// standing at the end learns from it. The battles themselves know nothing of it.
import type { LadderDef, LadderStepDef } from "../story/types.ts";
import { type BattleState, startBattle } from "./battle/state.ts";
import { readMap, readObstacles } from "./map.ts";
import { createRng, seedRng } from "./rng.ts";
import { type Rules, unitDef } from "./rules.ts";
import { DIFFICULTIES, type Difficulty, type FactionId, type GameState } from "./state.ts";
import { deploy } from "./world/deploy.ts";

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
  readonly squads: readonly LadderSquad[];
};

/** What became of the army in a battle, in the order of the army. */
export type LadderReport = {
  readonly won: boolean;
  readonly squads: readonly {
    readonly id: string;
    readonly unit: string;
    readonly learned: number;
    /** Now this, if it has risen. */
    readonly rose: string | null;
  }[];
};

export const findLadder = (rules: Pick<Rules, "ladders">, id: string): LadderDef | null =>
  rules.ladders?.find((ladder) => ladder.id === id) ?? null;

export function startLadder(
  def: LadderDef,
  { faction, difficulty, seed }: Pick<LadderState, "faction" | "difficulty" | "seed">,
): LadderState {
  if (!def.armies[faction]) throw new Error(`"${faction}" has no army`);
  return { ladder: def.id, faction, difficulty, seed, won: 0, fought: 0, squads: [] };
}

/** The next battle, null after the last one. */
export const stepOf = (def: LadderDef, { won }: Pick<LadderState, "won">): LadderStepDef | null =>
  def.steps[won] ?? null;

/** Units of which one may join now. None: the battle can begin. `victories`: over all games, not only this one. */
export function recruitsOf(def: LadderDef, state: LadderState, victories: number): readonly string[] {
  // One before each battle
  if (state.squads.length > state.won) return [];
  const step = stepOf(def, state);
  if (!step) return [];
  const army = def.armies[state.faction] ?? [];
  const more = (def.unlocks ?? []).filter(({ wins, from }) => wins <= victories && from <= state.won + 1);
  const roles = new Set([...step.joins, ...more.map(({ role }) => role)]);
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

export function recruit(def: LadderDef, state: LadderState, unit: string, victories: number): LadderState {
  if (!recruitsOf(def, state, victories).includes(unit)) throw new Error(`"${unit}" cannot join now`);
  const squad = { id: `a${state.squads.length + 1}`, unit, experience: 0 };
  return { ...state, squads: [...state.squads, squad] };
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
  return (stepOf(def, state)?.foes ?? []).map(({ role, rank }) => unitOf(rules, army[role], rank));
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

export function ladderBattle(rules: Rules, def: LadderDef, state: LadderState): GameState {
  const step = stepOf(def, state);
  const map = rules.maps.find(({ id }) => id === step?.map);
  if (!map) throw new Error(`Unknown map "${step?.map}"`);
  const [board, obstacles] = [readMap(map), readObstacles(map)];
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
      defender: { faction: foe, squads: deploy(rules, free, "defender", fresh(foes)) },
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

/** Everyone recovers. After a victory only those who are still standing learn. */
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
    const [next] = evolves?.to ?? [];
    // Nothing is left to learn on the highest rank
    if (!evolves || !next) return { squad: { ...squad, experience: 0 }, learned: 0, rose: null };
    const experience = squad.experience + learned;
    return experience < evolves.experience
      ? { squad: { ...squad, experience }, learned, rose: null }
      : { squad: { ...squad, unit: next, experience: experience - evolves.experience }, learned, rose: next };
  });
  return {
    state: {
      ...state,
      won: state.won + (won ? 1 : 0),
      fought: state.fought + 1,
      squads: after.map(({ squad }) => squad),
    },
    report: {
      won,
      squads: after.map(({ learned, rose }, index) => {
        const { id, unit } = state.squads[index] as LadderSquad;
        return { id, unit, learned, rose };
      }),
    },
  };
}

/** From storage: null if it is not (or no longer) a state of this ladder. */
export function readLadder(rules: Rules, def: LadderDef, stored: unknown): LadderState | null {
  const state = stored as Partial<LadderState> | null;
  if (typeof state !== "object" || state === null || state.ladder !== def.id) return null;
  const { faction, difficulty, seed, won, fought, squads } = state;
  const count = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
  if (typeof faction !== "string" || !Object.hasOwn(def.armies, faction)) return null;
  if (!difficulty || !DIFFICULTIES.includes(difficulty)) return null;
  if (!count(seed) || seed >= 2 ** 32 || !count(won) || won > def.steps.length || !count(fought)) return null;
  if (!Array.isArray(squads) || squads.length < won || squads.length > won + 1) return null;
  const known = squads.every(
    (squad: Partial<LadderSquad> | null, index) =>
      squad?.id === `a${index + 1}` &&
      rules.units.some(({ id }) => id === squad.unit) &&
      count(squad.experience),
  );
  return known ? { ladder: def.id, faction, difficulty, seed, won, fought, squads } : null;
}
