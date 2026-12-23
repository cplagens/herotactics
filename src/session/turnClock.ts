// The time a person has for a turn on the world map (GAME_DESIGN §4.8). The rules know no time: when it is up, the
// session lets the AI end the turn.

/** In minutes. 0: no limit. */
export const TIME_LIMITS = ["0", "2", "5", "10"] as const;
export type TimeLimit = (typeof TIME_LIMITS)[number];

export const timeLimitFrom = (stored: string | null): TimeLimit =>
  TIME_LIMITS.find((limit) => limit === stored) ?? "0";

/** After that the timer has not run: a device that was asleep must not cost anybody their turn. */
const LONGEST_STEP = 2000;

/**
 * Asked again and again, answers how many milliseconds are left, null without a limit. `turn` names the turn that is
 * being played, and null stops the clock.
 */
export function turnClock(): (now: number, turn: string | null, limit: TimeLimit) => number | null {
  let current: string | null = null;
  let used = 0;
  let last: number | null = null;
  return (now, turn, limit) => {
    if (turn !== null) {
      if (turn !== current) [current, used, last] = [turn, 0, null];
      if (last !== null) used += Math.min(now - last, LONGEST_STEP);
    }
    last = turn === null ? null : now;
    return limit === "0" ? null : Math.max(0, Number(limit) * 60_000 - used);
  };
}

export const clockText = (left: number): string => {
  const seconds = Math.ceil(left / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
