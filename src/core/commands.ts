// Everything that can be asked of the game and everything it can answer (ARCHITECTURE §5).
import type { Side, SquadId } from "./battle/state.ts";
import type { Hex } from "./hex.ts";
import type { GameState } from "./state.ts";

export type BattleCommand =
  | { readonly type: "moveSquad"; readonly squad: SquadId; readonly to: Hex }
  | { readonly type: "attack"; readonly squad: SquadId; readonly target: SquadId }
  /** `ability` is the position in the list of the unit, `target` the hex of a squad or the hex to change. */
  | {
      readonly type: "useAbility";
      readonly squad: SquadId;
      readonly ability: number;
      readonly target: Hex;
    }
  /** `spell` is an id, `target` a hex as with abilities. */
  | {
      readonly type: "castSpell";
      readonly squad: SquadId;
      readonly spell: string;
      readonly target: Hex;
    }
  | { readonly type: "endTurn"; readonly squad: SquadId };
export type Command = BattleCommand;

export type GameEvent =
  /** `path` contains start and goal. */
  | { readonly type: "squadMoved"; readonly squad: SquadId; readonly path: readonly Hex[] }
  /** `absorbed` went into the shield, `damage` got through, `health` is what the target has left. */
  | {
      readonly type: "squadHit";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly damage: number;
      readonly absorbed: number;
      readonly health: number;
      readonly counter: boolean;
    }
  /** Comes before the events of the effect. `power` is what the hero has left. */
  | {
      readonly type: "spellCast";
      readonly squad: SquadId;
      readonly spell: string;
      readonly target: Hex;
      readonly power: number;
    }
  /** Pulled or pushed. `path` contains start and goal. */
  | {
      readonly type: "squadShoved";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly path: readonly Hex[];
    }
  | {
      readonly type: "squadFell";
      readonly squad: SquadId;
      readonly damage: number;
      readonly absorbed: number;
      readonly health: number;
    }
  | {
      readonly type: "terrainChanged";
      readonly squad: SquadId;
      readonly hex: Hex;
      readonly from: string;
      readonly to: string;
    }
  | {
      readonly type: "squadShielded";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly shield: number;
    }
  | {
      readonly type: "squadHealed";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly amount: number;
      readonly health: number;
    }
  | {
      readonly type: "squadPoisoned";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly damage: number;
      readonly turns: number;
    }
  /** Comes before a `squadHit` for each squad in the area. `hexes` are those on the board, `target` included. */
  | {
      readonly type: "areaStruck";
      readonly squad: SquadId;
      readonly target: Hex;
      readonly hexes: readonly Hex[];
    }
  | {
      readonly type: "poisonHurt";
      readonly squad: SquadId;
      readonly damage: number;
      readonly health: number;
    }
  | { readonly type: "squadRouted"; readonly squad: SquadId }
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "turnStarted"; readonly squad: SquadId }
  | { readonly type: "battleEnded"; readonly winner: Side };

/** Reasons why a command is illegal. The interface has a text for each. */
export type RuleError =
  | "noBattle"
  | "battleOver"
  | "notActive"
  | "alreadyMoved"
  | "unreachable"
  | "noTarget"
  | "outOfRange"
  | "tooClose"
  | "noAbility"
  | "reloading"
  | "noSpell"
  | "noPower"
  | "noEffect"
  | "occupied";

export type Result =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: RuleError };
