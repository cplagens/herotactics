// What rivals mean for the plans of a hero: prey, a threat to a city, or someone to stay away from. Knows only what is
// in sight, and guesses the rest as a person would.
import { distance, type Hex, hexKey, sameHex } from "../../core/hex.ts";
import { type Rules, unitDef } from "../../core/rules.ts";
import { militiaOf, watchOf } from "../../core/world/city.ts";
import { treatyOf } from "../../core/world/diplomacy.ts";
import { armyOf, type Fighter, mightOf, oddsOf } from "../../core/world/might.ts";
import { marchOf } from "../../core/world/move.ts";
import { inSight } from "../../core/world/sight.ts";
import { type City, cityOn, type Hero, heroOn, type WorldState } from "../../core/world/state.ts";

/** From this advantage on, a rival is better avoided. */
const STRONGER = 130;
/** Nobody sees what stands in a foreign city. So many squads of its militia there are on the first day, and one more
 * after each of these spans. */
const MILITIA = 2;
const SPAN = 15;
/** Squads with a hero whom nobody has seen for a while. */
const HOST = 3;
/** Rivals this many hexes from a city can be there tomorrow or the day after. */
const NEAR = 9;

const fresh = (rules: Rules, units: readonly string[]): Fighter[] =>
  units.map((unit) => ({ unit, health: unitDef(rules, unit).health }));

/** Everybody who would fight for a foreign city, as far as one can tell. */
export function guessedDefence(rules: Rules, world: WorldState, city: City): Fighter[] {
  const plans = rules.buildings.filter(({ faction }) => faction === city.faction);
  const units = plans.flatMap((plan) => watchOf(plan) ?? []);
  const [hired] = plans.flatMap(({ recruits = [] }) => recruits);
  const size = MILITIA + Math.floor(world.day / SPAN);
  const militia = fresh(rules, [...units.slice(0, 1), ...units].slice(0, size));
  const host = heroOn(world, city.hex);
  return [...(host ? armyOf(host) : guessedHost(rules, world, city, hired)), ...militia];
}

/** As long as nobody has seen the hero of a city anywhere else, one has to expect them there. */
function guessedHost(rules: Rules, world: WorldState, city: City, unit: string | undefined): Fighter[] {
  if (world.heroes.some(({ faction }) => faction === city.faction)) return [];
  if (inSight(rules, world, world.turn).has(hexKey(city.hex))) return [];
  const hero = rules.heroes.find(({ faction }) => faction === city.faction);
  return hero && unit ? fresh(rules, [hero.id, ...Array<string>(HOST).fill(unit)]) : [];
}

/** The army one meets on the hex of a rival, in their own city together with its militia. */
export function preyOn(rules: Rules, world: WorldState, rival: Hero): Fighter[] {
  const city = cityOn(world, rival.hex);
  return city && city.faction === rival.faction ? guessedDefence(rules, world, city) : armyOf(rival);
}

/** Without those who have a treaty with them. */
export const rivalsOf = (world: WorldState, hero: Hero): Hero[] =>
  world.heroes.filter(({ faction }) => faction !== hero.faction && !treatyOf(world, hero.faction, faction));

/** Whether a clearly stronger rival could attack somebody on this hex within a day. */
export function isHunted(rules: Rules, world: WorldState, hero: Hero, hex: Hex): boolean {
  const might = mightOf(rules, armyOf(hero));
  return rivalsOf(world, hero).some(
    (rival) =>
      // Ground costs at least one point: closer than that is out of their reach
      distance(rival.hex, hex) <= marchOf(rules, world, rival) &&
      oddsOf(mightOf(rules, armyOf(rival)), might) >= STRONGER,
  );
}

export const isNear = (rival: Hero, city: City): boolean => distance(rival.hex, city.hex) <= NEAR;

/** Whether `hero` is needed in this city: rivals are near, the militia alone would lose, and together they can hold. */
export function needsHelp(rules: Rules, world: WorldState, city: City, hero: Hero): boolean {
  const near = rivalsOf(world, hero).filter((rival) => isNear(rival, city));
  if (near.length === 0) return false;
  const threat = Math.max(...near.map((rival) => mightOf(rules, armyOf(rival))));
  const militia = fresh(rules, militiaOf(rules, city, 0));
  const helped = [...armyOf(hero), ...fresh(rules, militiaOf(rules, city, hero.squads.length + 1))];
  const already = sameHex(hero.hex, city.hex);
  return (
    oddsOf(mightOf(rules, militia), threat) < STRONGER &&
    // Whoever cannot save it had better save themselves. Inside, they stay for a little less
    oddsOf(mightOf(rules, helped), threat) >= (already ? 60 : 80)
  );
}
