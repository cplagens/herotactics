// Levers (GAME_DESIGN §6): one kind of ground becomes another, everywhere on the board and for both sides.
// It breaks off with that: otherwise both sides would pull it to and fro.
import type { BattleEvent, RuleError } from "../commands.ts";
import { type Hex, hexKey } from "../hex.ts";
import type { Rules } from "../rules.ts";
import { hurtByChange, swapped } from "./rhythm.ts";
import type { BattleState, Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

export function pullLever(
  rules: Rules,
  before: BattleState,
  squad: Squad,
  { obstacle, hex, lever }: { obstacle: string; hex: Hex; lever: readonly [string, string] },
): Step | RuleError {
  const { board, changed } = swapped(before.board, lever);
  if (changed.length === 0) return "noEffect";
  const { [hexKey(hex)]: _, ...obstacles } = before.obstacles;
  // Whoever has pulled it ends the turn there right after, and pays then
  const { battle, events } = hurtByChange(rules, { ...before, board, obstacles }, changed, squad.id);
  return { battle, events: [{ type: "leverPulled", squad: squad.id, obstacle, hex, changed }, ...events] };
}
