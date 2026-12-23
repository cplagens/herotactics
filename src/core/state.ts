// The whole state of a game: plain JSON, never changed in place (ARCHITECTURE §5).
import type { BattleState } from "./battle/state.ts";

export type FactionId = string;
export type Controller = "human" | "ai";

export type GameState = {
  readonly story: string;
  readonly controllers: Readonly<Record<FactionId, Controller>>;
  /** Null while no battle is running. */
  readonly battle: BattleState | null;
};
