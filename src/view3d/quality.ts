// How much the picture costs. "auto" begins with everything and gives up a little at a time while the device is too slow.
// Knows neither three.js nor a clock, so that it can be tested.

export type Detail = "auto" | "rich" | "plain";

export type Quality = {
  /** Pixels of the device for each one of the page, at most. Phones report up to 4; more than 2 nobody sees. */
  readonly ratio: number;
  /** Width of the shadow map. */
  readonly shadows: number;
  /** Light from the surroundings, contact shadows and haze. */
  readonly extras: boolean;
  /** Of all particles, from 0 to 1. */
  readonly particles: number;
  /** What is very bright shines beyond its edges. Costs the most, so only for whoever asks for it. */
  readonly glow: boolean;
};

/** What nobody misses goes first. */
const STEPS = [
  { ratio: 2, shadows: 2048, extras: true, particles: 1, glow: false },
  { ratio: 1.5, shadows: 2048, extras: true, particles: 1, glow: false },
  { ratio: 1.5, shadows: 1024, extras: true, particles: 0.7, glow: false },
  { ratio: 1.5, shadows: 1024, extras: false, particles: 0.4, glow: false },
] as const satisfies readonly Quality[];
const LAST = STEPS.length - 1;

/** Pictures per second that are enough. */
const ENOUGH = 40;
/** Milliseconds: a new step first builds materials, and that says nothing about how it runs. */
const WARM = 1500;
const WINDOW = 2000;
/** After such a gap the page was in the background. */
const PAUSE = 1000;
/** So much faster it has to get, or else the picture is not what holds the device up. */
const GAIN = 1.1;

export type Pace = {
  readonly step: () => number;
  /** For each picture while something moves: milliseconds since the last one. Returns whether the step has changed. */
  readonly frame: (passed: number) => boolean;
};

export function createPace(): Pace {
  let step = 0;
  let [time, count] = [-WARM, 0];
  /** The rate with everything, once it was too low. */
  let first: number | null = null;
  let done = false;
  const go = (to: number) => {
    step = to;
    [time, count] = [-WARM, 0];
    return true;
  };
  return {
    step: () => step,
    frame(passed) {
      if (done || passed > PAUSE) return false;
      time += passed;
      if (time <= 0) return false;
      count++;
      if (time < WINDOW) return false;
      const rate = (count * 1000) / time;
      [time, count] = [0, 0];
      if (rate >= ENOUGH) return false;
      first ??= rate;
      if (step < LAST) return go(step + 1);
      done = true;
      // Phones that save power show 30 pictures at most, whatever is in them: then rather all of it
      return rate < first * GAIN && go(0);
    },
  };
}

/** One for the whole page: the next battle need not find out again. */
export const pace = createPace();

export function qualityOf(detail: Detail, step: number): Quality {
  if (detail === "rich") return { ...STEPS[0], glow: true };
  if (detail === "plain") return STEPS[3];
  return STEPS[step] ?? STEPS[3];
}
