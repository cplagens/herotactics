// Everything that can be asked of the game and everything it can answer (ARCHITECTURE §5).
import type { Side, SquadId } from "./battle/state.ts";
import type { Hex } from "./hex.ts";
import type { GameState } from "./state.ts";

export type BattleCommand =
  | { readonly type: "moveSquad"; readonly squad: SquadId; readonly to: Hex }
  | { readonly type: "attack"; readonly squad: SquadId; readonly target: SquadId }
  | { readonly type: "endTurn"; readonly squad: SquadId };
export type Command = BattleCommand;

export type GameEvent =
  /** `path` contains start and goal. */
  | { readonly type: "squadMoved"; readonly squad: SquadId; readonly path: readonly Hex[] }
  /** `health` is what the target has left. */
  | {
      readonly type: "squadHit";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly damage: number;
      readonly health: number;
      readonly counter: boolean;
    }
  | { readonly type: "squadRouted"; readonly squad: SquadId }
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "turnStarted"; readonly squad: SquadId }
  | { readonly type: "battleEnded"; readonly winner: Side };

/** Reasons why a command is illegal. The interface has a text for each. */
export type RuleError =
  "noBattle" | "battleOver" | "notActive" | "alreadyMoved" | "unreachable" | "noTarget" | "outOfRange";

export type Result =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: RuleError };
