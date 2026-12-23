// What a faction may know of a game (ARCHITECTURE §5). Interface and AI get nothing but this.
import type { FactionId, GameState } from "./state.ts";

export type PlayerView = GameState;

/** Nothing is hidden in a battle, so this still shows everything. Whatever gets hidden needs a filter for events too. */
export function viewFor(state: GameState, _faction: FactionId): PlayerView {
  return state;
}
