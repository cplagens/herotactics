// What a unit can take and deal, seen at a glance: the more health, the bigger its figure, and the more damage, the
// bigger its weapon.

export type Build = { readonly size: number; readonly weapon: number };
type Strength = { readonly health: number; readonly attack: number };

/** `all`: every unit of the story, so that a unit looks the same in every battle. Values are those when unhurt. */
export function buildOf(unit: Strength, all: readonly Strength[]): Build {
  const spread = (value: (strength: Strength) => number, smallest: number, biggest: number) => {
    const [least, most] = [Math.min(...all.map(value)), Math.max(...all.map(value))];
    return most > least ? smallest + ((biggest - smallest) * (value(unit) - least)) / (most - least) : 1;
  };
  return {
    size: spread(({ health }) => health, 0.95, 1.4),
    weapon: spread(({ attack }) => attack, 0.85, 1.25),
  };
}
