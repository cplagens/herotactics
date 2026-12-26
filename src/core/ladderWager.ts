// Wagers (GAME_DESIGN §6): before a battle of a ladder the player can stake something on doing more than winning. What is on
// offer can be done in this very battle, and it counts whether or not the battle is won.
import type { Amounts, LadderDef, LadderWagerDef } from "../story/types.ts";
import type { BattleState } from "./battle/state.ts";
import { type LadderReport, type LadderState, pay, stepOf } from "./ladder.ts";
import { type Achieved, fulfils } from "./ladderBadges.ts";
import { bossOf, ladderBattle } from "./ladderBattle.ts";
import { createRng, seedRng } from "./rng.ts";
import { obstacleDef, type Rules, terrainDef, unitDef } from "./rules.ts";
import { sumOf } from "./world/economy.ts";

/** What can be staked on in the next battle, always the same for the same battle. */
export function wagersOf(rules: Rules, def: LadderDef, state: LadderState): readonly LadderWagerDef[] {
  const { wagers } = def;
  const begun = (state.division ?? 0) > 0 || state.won + 1 >= (wagers?.from ?? 0);
  if (!wagers || !begun || !stepOf(def, state) || state.squads.length === 0) return [];
  const { battle } = ladderBattle(rules, def, state);
  if (!battle) return [];
  const led = bossOf(def, state) !== null;
  const { seed, fought } = state;
  return createRng(seedRng(seed, `wagers ${fought}`))
    .shuffled(wagers.goals.filter((wager) => canHappen(rules, battle, wager, led)))
    .slice(0, wagers.offers);
}

/** Whether the board and the enemies have what the goal needs. */
function canHappen(rules: Rules, battle: BattleState, { goal }: LadderWagerDef, led: boolean): boolean {
  const foes = battle.squads.filter(({ side }) => side === "defender");
  const ground = Object.values(battle.board).map(({ terrain }) => terrainDef(rules, terrain));
  const things = Object.values(battle.obstacles).map((id) => obstacleDef(rules, id));
  switch (goal.of) {
    case "chasm": {
      const deep = ground.some(({ chasm, gives }) => chasm || (gives && terrainDef(rules, gives).chasm));
      return deep && foes.filter(({ unit }) => !unitDef(rules, unit).steady).length >= goal.count;
    }
    case "blast":
      return things.some(({ blast }) => blast) && foes.length >= goal.count;
    case "lever":
      return things.some(({ lever }) => lever) && foes.length >= goal.count;
    case "ground":
      return ground.some(({ harm }) => harm) && foes.length >= goal.count;
    case "routed":
      return foes.length >= goal.count;
    case "unhurt":
    case "fast":
      return foes.length >= goal.foes;
    case "circle":
      return battle.goal !== null;
    case "leader":
      return led;
    // Both depend on what the player does before the battle, or come by themselves
    case "outnumbered":
    case "finish":
      return false;
  }
}

/** Null takes it back, for as long as the battle has not begun. */
export function stake(rules: Rules, def: LadderDef, state: LadderState, id: string | null): LadderState {
  if (!def.wagers) throw new Error(`"${def.id}" has no wagers`);
  const { wager, ...rest } = state;
  const free = wager === undefined ? rest : { ...rest, purse: sumOf(rest.purse, def.wagers.stake) };
  if (id === null) return free;
  if (!wagersOf(rules, def, state).some((one) => one.id === id)) throw new Error(`Nobody offers "${id}"`);
  return { ...free, purse: pay(free, def.wagers.stake, id), wager: id };
}

type After = { readonly state: LadderState; readonly report: LadderReport };

/** `before`: with the wager. `after`: from `afterBattle()`, which has already forgotten it. */
export function settleWager(def: LadderDef, before: LadderState, after: After, done: Achieved): After {
  const wager = def.wagers?.goals.find(({ id }) => id === before.wager);
  if (!wager) return after;
  const won = fulfils(wager, done);
  const prize: Amounts = won ? wager.prize : {};
  return {
    state: { ...after.state, purse: sumOf(after.state.purse, prize) },
    report: { ...after.report, wager: { id: wager.id, won } },
  };
}

/** From storage. A stake on something that is no longer offered comes back. */
export function readWager(rules: Rules, def: LadderDef, state: LadderState, stored: unknown): LadderState {
  if (typeof stored !== "string" || !def.wagers) return state;
  if (wagersOf(rules, def, state).some(({ id }) => id === stored)) return { ...state, wager: stored };
  return { ...state, purse: sumOf(state.purse, def.wagers.stake) };
}
