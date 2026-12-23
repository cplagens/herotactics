// The only way to change a game (ARCHITECTURE §5). The input stays as it is, so earlier states can be kept.
import { applyBattle, legalBattleCommands } from "./battle/apply.ts";
import { findSquad } from "./battle/state.ts";
import type { Command, Result } from "./commands.ts";
import type { Rules } from "./rules.ts";
import type { FactionId, GameState } from "./state.ts";

/** Checks the rules, not who sent the command: that is up to the session, which knows the players. */
export function apply(rules: Rules, state: GameState, command: Command): Result {
  if (!state.battle) return { ok: false, reason: "noBattle" };
  const result = applyBattle(rules, state.battle, command);
  if (!result.ok) return result;
  return { ok: true, state: { ...state, battle: result.battle }, events: result.events };
}

/** Everything `actor` can do now, empty while it is someone else's turn. */
export function legalCommands(rules: Rules, state: GameState, actor: FactionId): Command[] {
  const { battle } = state;
  const active = battle && findSquad(battle, battle.active);
  if (!battle || !active || battle.sides[active.side] !== actor) return [];
  return legalBattleCommands(rules, battle);
}
