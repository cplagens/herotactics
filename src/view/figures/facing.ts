// Where squads look: at the nearest enemy, or at whoever they are striking. Headings lie on the ground, 0 = east,
// clockwise; turning the map does not change them.
import type { Spot } from "../hexLayout.ts";

const FULL_TURN = 2 * Math.PI;
/** Turning: after this many milliseconds about a third of the way is left. */
const PACE = 70;
/** Less than this is the same distance. */
const EQUAL = 0.5;

/**
 * The way to look for the nearest enemy, null if there is none. If several are equally near, the one closest to
 * where the squad already looks stays the one: otherwise it would twitch.
 */
export function headingToNearest(own: Spot, enemies: readonly Spot[], heading: number | null): number | null {
  let best: { readonly to: number; readonly far: number; readonly turn: number } | null = null;
  for (const enemy of enemies) {
    const to = headingTo(own, enemy);
    if (to === null) continue;
    const far = Math.hypot(enemy.x - own.x, enemy.y - own.y);
    const turn = heading === null ? 0 : Math.abs(shortest(heading, to));
    const nearer = !best || far < best.far - EQUAL;
    if (nearer || (best && far < best.far + EQUAL && turn < best.turn - 1e-6)) best = { to, far, turn };
  }
  return best?.to ?? null;
}

/** Null: both are the same place. */
export function headingTo(from: Spot, to: Spot): number | null {
  const [x, y] = [to.x - from.x, to.y - from.y];
  return Math.hypot(x, y) < 0.01 ? null : Math.atan2(y, x);
}

/** A bit further towards the goal, the short way round. */
export function turnTowards(heading: number, goal: number, passed: number): number {
  const left = shortest(heading, goal);
  return Math.abs(left) < 0.01 ? goal : heading + left * (1 - Math.exp(-passed / PACE));
}

/** From -π to π. */
function shortest(from: number, to: number): number {
  const way = (to - from) % FULL_TURN;
  if (way > Math.PI) return way - FULL_TURN;
  return way < -Math.PI ? way + FULL_TURN : way;
}
