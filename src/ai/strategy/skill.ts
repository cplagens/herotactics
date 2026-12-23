// How well the AI plays on the world map at each difficulty (GAME_DESIGN §7). Its income is a matter of the rules.
import type { Difficulty } from "../../core/state.ts";

export type Strategy = {
  /** Percent of the walks that do not go to the best goal, but to one of the next best. */
  readonly mistakes: number;
  /** Percent of the might of guards that is needed to attack them. Measured: at 150 almost every battle is won. */
  readonly guards: number;
  /** The same for garrisons that are always about as strong as whoever comes. */
  readonly garrisons: number;
  /** The same for rivals and their cities. Whoever dares less starts later. */
  readonly rivals: number;
};

export const STRATEGIES: Readonly<Record<Difficulty, Strategy>> = {
  easy: { mistakes: 30, guards: 230, garrisons: 110, rivals: 300 },
  normal: { mistakes: 10, guards: 170, garrisons: 95, rivals: 180 },
  hard: { mistakes: 0, guards: 150, garrisons: 90, rivals: 140 },
  // More income alone does not win more games. Attacking guards earlier does not either
  hardest: { mistakes: 0, guards: 150, garrisons: 90, rivals: 110 },
};

/** Until this day a rival has to be clearly weaker. Afterwards the AI dares more from day to day, or no game would end. */
const PATIENT_DAYS = 20;
const BOLDEST = 75;

export const daring = ({ rivals }: Strategy, day: number): number =>
  Math.max(BOLDEST, rivals - 2 * Math.max(0, day - PATIENT_DAYS));
