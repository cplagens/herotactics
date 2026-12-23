// Small settings in localStorage. Losing them is harmless; saves will not be kept here (ARCHITECTURE §8).
const PREFIX = "herotactics-";

export type Setting = "language" | "speed" | "opponent" | "rivals" | "clock" | "meter" | "moved";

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
