// The whole state of a game: plain JSON, never changed in place (ARCHITECTURE §5).
import type { BattleState } from "./battle/state.ts";
import type { RngState } from "./rng.ts";
import type { WorldState } from "./world/state.ts";

export type FactionId = string;
export type Controller = "human" | "ai";

/** From weak to strong (GAME_DESIGN §7). The ids are part of the save format; a story may give them other names. */
export const DIFFICULTIES = ["easy", "normal", "hard", "hardest"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type GameState = {
  readonly story: string;
  readonly controllers: Readonly<Record<FactionId, Controller>>;
  /** `battle` counts only where a person fights against the AI, `world` for the AI on the world map and its income. */
  readonly difficulty: { readonly battle: Difficulty; readonly world: Difficulty };
  /** Changes with every command. Decides the luck of its hits. Whoever plays gets other numbers (`viewFor`). */
  readonly random: RngState;
  /** Null for a battle that was chosen on its own. */
  readonly world: WorldState | null;
  /** Null while no battle is running. On the world map the turn waits until it is over. */
  readonly battle: BattleState | null;
};
