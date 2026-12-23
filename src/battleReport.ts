// The report after a battle: what the AI found, together with the events of those turns. Belongs to the entry point,
// like battle.ts.
import type { TurningPoint } from "./ai/battle/report.ts";
import { type Foreseen, foresee } from "./core/battle/foresee.ts";
import type { BattleState, Side } from "./core/battle/state.ts";
import type { BattleCommand } from "./core/commands.ts";
import type { Rules } from "./core/rules.ts";
import type { GameState } from "./core/state.ts";
import type { PlayedTurn } from "./session/history.ts";
import type { ReportEntry } from "./ui/battle/reportText.ts";

export function reportEntries(
  rules: Rules,
  state: GameState,
  turns: readonly PlayedTurn[],
  points: readonly TurningPoint[],
  side: Side,
): ReportEntry[] {
  return points.flatMap(({ turn, swing, instead }) => {
    const played = turns[turn];
    if (!played) return [];
    const { before: battle, events } = played;
    return [{ battle, events, side, swing, instead: instead && eventsOf(rules, state, battle, instead) }];
  });
}

/** What the commands would have done, one after another. */
function eventsOf(
  rules: Rules,
  state: GameState,
  battle: BattleState,
  commands: readonly BattleCommand[],
): Foreseen[] {
  let now: GameState = { ...state, battle };
  return commands.flatMap((command) => {
    const result = foresee(rules, now, command);
    if (!result.ok) return [];
    now = result.state;
    return result.events;
  });
}
