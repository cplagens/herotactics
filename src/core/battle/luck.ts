// Chance in battle (GAME_DESIGN §6): every hit does a little more or less than the formula says. All amounts within
// the spread are equally likely, so the formula stays the average and the preview can name both ends.
import type { Rng } from "../rng.ts";
import type { BattleState } from "./state.ts";

/** Percent of the damage by which a hit can differ. New battles start with it; it is then part of their state. */
export const LUCK = 15;

/** How much more a hit does, from `-spread` to `spread`. `counter`: it is the answer to an attack. */
export type Luck = (spread: number, counter: boolean) => number;

/** The average. For everyone who looks ahead: what the dice will say is nobody's business. */
export const evenLuck: Luck = () => 0;

export const drawnFrom =
  (rng: Rng): Luck =>
  (spread) =>
    spread === 0 ? 0 : rng.int(2 * spread + 1) - spread;

/** Never below 1: up to 3 damage, the spread rounds to nothing. */
export function withLuck(battle: BattleState, damage: number, luck: Luck, counter: boolean): number {
  return damage + luck(Math.floor((damage * battle.luck + 50) / 100), counter);
}
