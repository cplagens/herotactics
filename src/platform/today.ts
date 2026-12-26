// Which day it is where the player is. Counted in days since 1970, so that yesterday is one less, whatever the clocks do.
const DAY = 86_400_000;

export const dayOf = (now: Date): number =>
  Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);

export const today = (): number => dayOf(new Date());

/** "26. Dezember 2026" */
export const dateText = (day: number, language: string): string =>
  new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date(day * DAY));
