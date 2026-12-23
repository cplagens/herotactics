// The only way to change a game (ARCHITECTURE §5). The input stays as it is, so earlier states can be kept.
import { applyBattle, legalBattleCommands } from "./battle/apply.ts";
import { drawnFrom } from "./battle/luck.ts";
import { findSquad } from "./battle/state.ts";
import type { Command, GameEvent, Result } from "./commands.ts";
import { createRng, nextRandom } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { FactionId, GameState } from "./state.ts";

/** Checks the rules, not who sent the command: that is up to the session, which knows the players. */
export function apply(rules: Rules, state: GameState, command: Command): Result {
  if (!state.battle) return { ok: false, reason: "noBattle" };
  const result = applyBattle(rules, state.battle, command, drawnFrom(createRng(state.random)));
  if (!result.ok) return result;
  const random = nextRandom(state.random);
  return { ok: true, state: { ...state, random, battle: result.battle }, events: result.events };
}

/**
 * Whether a command with these events may be taken back (GAME_DESIGN §7): nobody has learned anything from it and
 * nobody was hurt. Names what is harmless, so that a new event counts as a revelation until someone decides.
 */
export function revealsNothing(events: readonly GameEvent[]): boolean {
  return events.every(({ type }) => type === "squadMoved");
}

/** Whose command the game waits for, null when there is nothing to do. */
export function activeFaction({ battle }: GameState): FactionId | null {
  const active = battle && !battle.winner && findSquad(battle, battle.active);
  return active ? battle.sides[active.side] : null;
}

/** Everything `actor` can do now, empty while it is someone else's turn. */
export function legalCommands(rules: Rules, state: GameState, actor: FactionId): Command[] {
  return state.battle && activeFaction(state) === actor ? legalBattleCommands(rules, state.battle) : [];
}
