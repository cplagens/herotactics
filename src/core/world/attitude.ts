// What an AI faction thinks of another one, and why (GAME_DESIGN §4.6). The interface shows exactly what the AI decides
// by. Works on what the faction knows (`knownWorld`): it cannot be angry about something it has not seen.
import { distance, type Hex, toOffset } from "../hex.ts";
import { ritualLeft } from "../modules/ritual.ts";
import { findBuilding, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { FORGET, giftOf, treatyOf } from "./diplomacy.ts";
import { armyOf, mightOf, oddsOf } from "./might.ts";
import type { WorldState } from "./state.ts";

/** The interface has a text for each. */
export type AttitudeReason =
  | "rivals"
  | "ourLand"
  | "ourCity"
  | "leader"
  | "stronger"
  | "weaker"
  | "homeless"
  | "almostWon"
  | "commonEnemy"
  | "kept"
  | "broken"
  | "gift"
  | "ritual";

export type Attitude = {
  readonly value: number;
  readonly reasons: readonly { readonly reason: AttitudeReason; readonly amount: number }[];
};

/** From this value on it agrees to a truce, or to a peace. Below the last one it ends a peace. */
export const TRUCE_FROM = 0;
export const PEACE_FROM = 20;
export const WAR_BELOW = -20;

/** Nobody gives up before this day, nor with more than this against them. */
export const BEATEN = { day: 20, percent: 200 };

/** Only one of them can win in the end. */
const RIVALS = -10;
const OUTPOST = -6;
const MOST_LAND = -30;
const CITY = -40;
/** Whoever holds half as much again as we do is a danger to everyone. A city counts as so many outposts. */
const LEADS = 150;
const LEADER = -10;
const CITY_COUNTS = 4;
/** Percent of our might that a hero in sight has. */
const STRONG = 130;
const WEAK = 55;
const STRONGER = 25;
const WEAKER = -25;
/** Whoever has no city needs one, and whoever has taken the last one wants to see the end. */
const HOMELESS = -60;
const ALMOST_WON = -60;
/** Whoever is about to win has to be stopped, treaty or not. */
const RITUAL = -80;
const COMMON_ENEMY = 10;
const MOST_KEPT = 20;
const BROKEN = -40;

export function attitudeOf(rules: Rules, known: WorldState, faction: FactionId, toward: FactionId): Attitude {
  const reasons: { reason: AttitudeReason; amount: number }[] = [];
  const add = (reason: AttitudeReason, amount: number) => {
    if (amount !== 0) reasons.push({ reason, amount });
  };
  const citiesOf = (one: FactionId) => known.cities.filter((city) => city.faction === one);
  const outpostsOf = (one: FactionId) => known.outposts.filter(({ owner }) => owner === one);
  const [own, theirs] = [citiesOf(faction), citiesOf(toward)];

  add("rivals", RIVALS);
  const farFrom = (cities: typeof own, hex: Hex) =>
    Math.min(...cities.map((city) => distance(city.hex, hex)));
  const land = outpostsOf(toward).filter(
    ({ hex }) => own.length > 0 && farFrom(own, hex) < farFrom(theirs, hex),
  );
  add("ourLand", Math.max(MOST_LAND, OUTPOST * land.length));
  // Nobody sees from outside what is built there, but nobody forgets where they have lived
  const lost = theirs.some(({ hex, buildings }) =>
    [...buildings, ...builtOn(rules, known, hex)].some((id) => findBuilding(rules, id).faction === faction),
  );
  if (lost) add("ourCity", CITY);
  if (oddsOf(landOf(known, toward), landOf(known, faction)) >= LEADS) add("leader", LEADER);

  const [ours, other] = [faction, toward].map((one) => mightiestOf(rules, known, one)) as [number, number];
  if (other > 0) {
    const odds = oddsOf(other, ours);
    if (odds >= STRONG) add("stronger", STRONGER);
    else if (odds <= WEAK) add("weaker", WEAKER);
  }
  if (own.length === 0) add("homeless", HOMELESS);
  if ((known.exile[toward] ?? 0) > 0) add("almostWon", ALMOST_WON);
  if (ritualLeft(rules, known, toward) !== null) add("ritual", RITUAL);
  const common = known.factions.some(
    (one) =>
      one !== faction && one !== toward && !treatyOf(known, one, faction) && !treatyOf(known, one, toward),
  );
  if (common) add("commonEnemy", COMMON_ENEMY);
  const treaty = treatyOf(known, faction, toward);
  if (treaty) add("kept", Math.min(MOST_KEPT, known.day - treaty.since));
  const breach = known.broken.find(({ by, to }) => by === toward && to === faction);
  if (breach) add("broken", Math.min(0, BROKEN + FORGET * (known.day - breach.day)));
  add("gift", giftOf(known, toward, faction));
  return { value: reasons.reduce((sum, { amount }) => sum + amount, 0), reasons };
}

/** What somebody holds, counted in outposts. */
const landOf = ({ outposts, cities }: WorldState, one: FactionId): number =>
  outposts.filter(({ owner }) => owner === one).length +
  CITY_COUNTS * cities.filter(({ faction }) => faction === one).length;

const mightiestOf = (rules: Rules, { heroes }: WorldState, one: FactionId): number =>
  Math.max(0, ...heroes.filter(({ faction }) => faction === one).map((hero) => mightOf(rules, armyOf(hero))));

/**
 * Whether an AI gives up: `toward` has clearly more land, and an army in sight that ours could not stop. Either alone
 * says little, a beaten hero is back within days. Without a city it is over soon anyway, so they try to get one.
 */
export function isBeaten(rules: Rules, known: WorldState, faction: FactionId, toward: FactionId): boolean {
  if (known.day < BEATEN.day || !known.cities.some((city) => city.faction === faction)) return false;
  return (
    oddsOf(landOf(known, toward), landOf(known, faction)) >= BEATEN.percent &&
    oddsOf(mightiestOf(rules, known, toward), mightiestOf(rules, known, faction)) >= BEATEN.percent
  );
}

/** The buildings with which the city on this hex has begun the game. */
function builtOn(rules: Rules, { id }: WorldState, hex: Hex): readonly string[] {
  const def = rules.worlds.find((world) => world.id === id);
  const { column, row } = toOffset(hex);
  return def?.starts.find((start) => start.column === column && start.row === row)?.buildings ?? [];
}
