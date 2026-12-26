// Small settings in localStorage. Losing them is harmless; saves will not be kept here (ARCHITECTURE §8).
const PREFIX = "herotactics-";

export type Setting =
  | "language"
  | "speed"
  | "opponent"
  | "rivals"
  | "clock"
  | "meter"
  | "moved"
  | "ladder"
  | "chronicle"
  | "free"
  | "daily"
  | "onslaught"
  | "victories"
  | "badges"
  | "puzzles"
  | "sound"
  | "music"
  | "soundVolume"
  | "musicVolume"
  | "detail";

// Browsers can forbid storage, and then the mere access throws
export function readSetting(name: Setting): string | null {
  try {
    return localStorage.getItem(PREFIX + name);
  } catch {
    return null;
  }
}

export function writeSetting(name: Setting, value: string): void {
  try {
    localStorage.setItem(PREFIX + name, value);
  } catch {
    // Applies until the page is closed
  }
}

/** Percent, 100 = as the story asks for it. */
export function chosenVolume(name: "soundVolume" | "musicVolume"): number {
  const stored = readSetting(name);
  const volume = stored === null || stored === "" ? Number.NaN : Number(stored);
  return Number.isSafeInteger(volume) && volume >= 0 && volume <= 200 ? volume : 100;
}

/** How much the picture in three dimensions may cost. */
export function chosenDetail(): "auto" | "rich" | "plain" {
  const stored = readSetting("detail");
  return stored === "rich" || stored === "plain" ? stored : "auto";
}

const SPEEDS = [0, 0.5, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** How fast figures move, 0 = not at all: as chosen, or else what the device asks for. */
export function chosenSpeed(): Speed {
  const stored = readSetting("speed");
  const chosen = SPEEDS.find((speed) => String(speed) === stored);
  if (chosen !== undefined) return chosen;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  return usualSpeed(Math.min(innerWidth, innerHeight));
}

/** On a large screen the same step crosses three times as many pixels, which looks hectic. `side`: the shorter one. */
export const usualSpeed = (side: number): Speed => (side < 600 ? 1 : 0.5);
