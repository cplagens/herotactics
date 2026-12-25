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
  | "victories"
  | "sound"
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

/** How much the picture in three dimensions may cost. */
export function chosenDetail(): "auto" | "rich" | "plain" {
  const stored = readSetting("detail");
  return stored === "rich" || stored === "plain" ? stored : "auto";
}

/** How fast figures move, 0 = not at all: as chosen, or else what the device asks for. */
export function chosenSpeed(): 0 | 1 | 2 {
  const stored = readSetting("speed");
  if (stored === "0" || stored === "1" || stored === "2") return Number(stored) as 0 | 1 | 2;
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
}
