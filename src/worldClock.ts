// Runs the clock of a game on the world map, shows it and says when it is up. Belongs to the entry point, like world.ts.
import { readSetting, writeSetting } from "./platform/settings.ts";
import { clockText, TIME_LIMITS, type TimeLimit, timeLimitFrom, turnClock } from "./session/turnClock.ts";

const STEP = 500;
/** From here on it is worth a warning. */
const SOON = 30_000;

export type ClockShown = {
  readonly limit: TimeLimit;
  readonly left: string | null;
  readonly urgent: boolean;
};

export type WorldClock = {
  readonly start: () => void;
  /** The next of the limits, for this and all later games. The turn begins anew with it. */
  readonly change: () => void;
  readonly close: () => void;
};

export function worldClock(
  /** Names the turn a person is playing right now. Null: nobody has to hurry. */
  turn: () => string | null,
  show: (shown: ClockShown) => void,
  onSoon: () => void,
  /** Answers whether the turn is over. If not, it is asked again. */
  onUp: () => Promise<boolean>,
  onError: (error: unknown) => void,
): WorldClock {
  let limit = timeLimitFrom(readSetting("clock"));
  let clock = turnClock();
  let warned: string | null = null;
  let ending = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  const tick = () => {
    const now = document.hidden ? null : turn();
    const left = clock(performance.now(), now, limit);
    const urgent = left !== null && left <= SOON;
    show({ limit, left: left === null ? null : clockText(left), urgent });
    if (now === null || left === null || ending) return;
    if (urgent && warned !== now) {
      warned = now;
      onSoon();
    }
    if (left > 0) return;
    ending = true;
    onUp()
      .catch(onError)
      .finally(() => {
        ending = false;
      });
  };
  return {
    start() {
      timer ??= setInterval(tick, STEP);
      tick();
    },
    change() {
      limit = TIME_LIMITS[(TIME_LIMITS.indexOf(limit) + 1) % TIME_LIMITS.length] ?? "0";
      writeSetting("clock", limit);
      clock = turnClock();
      warned = null;
      tick();
    },
    close() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    },
  };
}
