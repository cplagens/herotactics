// What a faction may know of a game (ARCHITECTURE §5). Interface and AI get nothing but this.
import { createRng, seedRng } from "./rng.ts";
import type { FactionId, GameState } from "./state.ts";

export type PlayerView = GameState;

/**
 * Hides the random numbers, or a preview or an AI could know the luck of a hit beforehand. In their place come others
 * that depend on them, for the mistakes of the AI. Nothing else is hidden in a battle; whatever will be needs a
 * filter for events too.
 */
export function viewFor(state: GameState, _faction: FactionId): PlayerView {
  return { ...state, random: seedRng(createRng(state.random).int(2 ** 32), "view") };
}
