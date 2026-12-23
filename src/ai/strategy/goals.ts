// Where a hero could go and what that is worth (ARCHITECTURE §6). Everything is rated by the same measure, then divided
// by the way: near and good beats far and splendid.
import { distance, type Hex, hexKey, neighbours, sameHex } from "../../core/hex.ts";
import { findDef, findSkill, heroDefOf, type Rules, unitDef } from "../../core/rules.ts";
import { MAX_SQUADS, offersOf } from "../../core/world/city.ts";
import { treatyOf } from "../../core/world/diplomacy.ts";
import { canPay, purseOf } from "../../core/world/economy.ts";
import { garrisonOf } from "../../core/world/garrison.ts";
import { armyOf, mightOf, oddsOf } from "../../core/world/might.ts";
import { heroReach, isHostile, marchOf } from "../../core/world/move.ts";
import {
  cityOn,
  findOn,
  guardOn,
  type Hero,
  heroOn,
  originalFields,
  outpostOn,
  type WorldState,
} from "../../core/world/state.ts";
import { canFeed, squadToReplace } from "./cities.ts";
import { hurtsTomorrow } from "./danger.ts";
import { ritualWorth } from "./ritual.ts";
import { guessedDefence, isHunted, isNear, needsHelp, preyOn, rivalsOf } from "./rivals.ts";
import { daring, type Strategy } from "./skill.ts";
import { choiceWorth, HORIZON, worthOf } from "./worth.ts";

export type Goal = { readonly hex: Hex; readonly rating: number; readonly reason: string };

/** For each percent of missing health, and for each squad that could be hired. */
const WOUND = 4;
const HIRE = 90;
/** For each hex that has never been seen. */
const UNSEEN = 4;
const BATTLE = 20;
/** Percent of health that may be missing in an army that is ready for an equal fight. */
const WELL = 10;
/** A night on ground that hurts everyone: worth it for an outpost, not for a look around. */
const BAD_NIGHT = 150;
/** To beat a rival. A city is worth more than any outpost, and everything to whoever has none. */
const RIVAL = 250;
const CITY = 1500;
const ONLY_CITY = 5000;
/** To end it with a rival who has no city left: stay until their time is up, or beat their hero. */
const FINISH = 1500;
/** Percent of the might needed by whoever has nothing left to lose. */
const DESPERATE = 60;
/** To save a city of one's own. */
const SAVE = 1200;
/** To be at home while somebody stronger is about, and what it costs to go where they can get at the hero. */
const SHELTER = 300;
const HUNTED = 300;

/** Every place worth going to, the best first. The hex of the hero itself means: stay. */
export function goalsFor(rules: Rules, world: WorldState, hero: Hero, strategy: Strategy): Goal[] {
  const reached = heroReach(rules, world, hero);
  const march = marchOf(rules, world, hero);
  const might = mightOf(rules, armyOf(hero));
  const bold = daring(strategy, world.day);
  const own = world.cities.filter(({ faction }) => faction === hero.faction);
  const goals: Goal[] = [];
  const add = (hex: Hex, value: number, reason: string) => {
    const way = sameHex(hex, hero.hex) ? 0 : reached.get(hexKey(hex))?.cost;
    if (way === undefined || value <= 0) return;
    const today = way > 0 && way <= hero.moves;
    const price =
      (today && hurtsTomorrow(rules, world, hero, hex) ? BAD_NIGHT : 0) +
      (!own.some((city) => sameHex(city.hex, hex)) && isHunted(rules, world, hero, hex) ? HUNTED : 0);
    if (value <= price) return;
    goals.push({ hex, rating: Math.floor(((value - price) * 100 * march) / (march + way)), reason });
  };

  const wounds = woundsOf(rules, hero);
  const ready = wounds <= WELL && hero.squads.length === MAX_SQUADS;
  /** What it brings to beat whoever stands there, null if they are too strong. */
  const prize = (hex: Hex): number | null => {
    const guard = guardOn(world, hex);
    if (!guard) return 0;
    const odds = oddsOf(might, mightOf(rules, garrisonOf(rules, guard, hero)));
    // Waiting makes nobody stronger than those who keep up: go as soon as everyone is well
    const enough = guard.match > 0 && ready ? Math.min(strategy.guards, strategy.garrisons) : strategy.guards;
    if (odds < enough) return null;
    return worthOf(rules, guard.reward) + BATTLE;
  };

  for (const place of world.outposts) {
    const { hex, outpost, owner } = place;
    const won = prize(hex);
    if (owner === hero.faction || won === null) continue;
    if (owner && treatyOf(world, hero.faction, owner)) continue;
    const def = rules.outposts.find(({ id }) => id === outpost);
    const sacred = ritualWorth(rules, world, hero.faction, place);
    add(hex, worthOf(rules, def?.income ?? {}) * HORIZON + won + sacred, "take an outpost");
  }
  for (const { hex, find } of world.finds) {
    const won = prize(hex);
    // Whoever stands on it has chosen not to choose
    if (won === null || sameHex(hex, hero.hex)) continue;
    const best = Math.max(
      ...findDef(rules, find).choices.map((choice) => choiceWorth(rules, choice, wounds)),
    );
    add(hex, best + won, "look at a find");
  }
  for (const { hex } of world.guards) {
    const won = outpostOn(world, hex) || findOn(world, hex) ? null : prize(hex);
    if (won) add(hex, won, "beat guards");
  }
  for (const rival of rivalsOf(world, hero)) {
    if (oddsOf(might, mightOf(rules, preyOn(rules, world, rival))) < bold) continue;
    // In their city it is about the city, see below
    if (cityOn(world, rival.hex)) continue;
    // To beat whoever threatens a city is the best way to save it
    const threat = own.some((city) => isNear(rival, city) && needsHelp(rules, world, city, hero));
    const worth = isHomeless(world, rival.faction) ? FINISH : RIVAL;
    add(rival.hex, worth + (threat ? SAVE : 0), "beat a rival");
  }
  const home = own.some(({ hex }) => sameHex(hex, hero.hex));
  if (home && world.factions.some((one) => one !== hero.faction && isHomeless(world, one))) {
    add(hero.hex, FINISH, "hold the city until they are out");
  }
  for (const city of world.cities) {
    if (treatyOf(world, hero.faction, city.faction)) continue;
    if (city.faction !== hero.faction) {
      const won = prize(city.hex);
      if (guardOn(world, city.hex)) {
        if (won !== null) add(city.hex, (own.length > 0 ? CITY : ONLY_CITY) + won, "take a neutral city");
        continue;
      }
      const odds = oddsOf(might, mightOf(rules, guessedDefence(rules, world, city)));
      if (odds >= (own.length > 0 ? bold : DESPERATE)) {
        add(city.hex, own.length > 0 ? CITY : ONLY_CITY, "take a city");
      }
      continue;
    }
    const guest = heroOn(world, city.hex);
    if (guest && guest.id !== hero.id) continue;
    if (needsHelp(rules, world, city, hero)) add(city.hex, SAVE, "defend a city");
    else if (isHunted(rules, world, hero, hero.hex))
      add(city.hex, SHELTER, "get away from somebody stronger");
    add(city.hex, wounds * WOUND + hopeOf(rules, world, hero, city.hex), "rest and hire at home");
  }
  for (const { hex, unseen } of frontier(rules, world, hero, reached)) add(hex, unseen * UNSEEN, "explore");
  if (hurtsTomorrow(rules, world, hero, hero.hex)) {
    // Anywhere else will do, the nearer the better
    for (const { hex, cost } of reached.values()) {
      if (cost > hero.moves || isHostile(world, hex, hero.faction)) continue;
      if (!hurtsTomorrow(rules, world, hero, hex)) add(hex, 1, "leave bad ground");
    }
  }
  return goals.sort((a, b) => b.rating - a.rating);
}

/** Everyone hears of it (`exile`). */
const isHomeless = ({ exile }: WorldState, rival: string): boolean => (exile[rival] ?? 0) > 0;

/** Percent of health that hero and squads lack. */
export function woundsOf(rules: Rules, hero: Hero): number {
  const army = armyOf(hero);
  const most = army.reduce((sum, { unit }) => sum + unitDef(rules, unit).health, 0);
  const left = army.reduce((sum, { health }) => sum + health, 0);
  return Math.floor(((most - left) * 100) / most);
}

/** What can be hired there with the money of today. */
function hopeOf(rules: Rules, world: WorldState, hero: Hero, hex: Hex): number {
  const city = world.cities.find((one) => sameHex(one.hex, hex));
  if (!city) return 0;
  const purse = purseOf(world, hero.faction);
  const some = offersOf(rules, city).some(
    (unit) => canPay(purse, unitDef(rules, unit).cost ?? {}) && canFeed(rules, world, hero.faction, unit),
  );
  if (squadToReplace(rules, world, city, hero)) return HIRE;
  return some ? HIRE * Math.max(0, MAX_SQUADS - hero.squads.length) : 0;
}

/** Known hexes at the edge of the unknown, and how much there would be to see. The size of the map is no secret. */
function frontier(
  rules: Rules,
  world: WorldState,
  hero: Hero,
  reached: ReturnType<typeof heroReach>,
): { readonly hex: Hex; readonly unseen: number }[] {
  const explored = new Set(world.explored[hero.faction] ?? []);
  const fields = originalFields(rules, world);
  const unknown = [...fields.values()].filter(({ hex }) => !explored.has(hexKey(hex)));
  if (unknown.length === 0) return [];
  const far = hero.skills.reduce(
    (sum, id) => sum + (findSkill(rules, id).sight ?? 0),
    heroDefOf(rules, hero.unit).sight,
  );
  const isUnknown = (hex: Hex) => fields.has(hexKey(hex)) && !explored.has(hexKey(hex));
  return [...reached.values()]
    .filter(
      ({ hex }) =>
        !sameHex(hex, hero.hex) && !isHostile(world, hex, hero.faction) && neighbours(hex).some(isUnknown),
    )
    .map(({ hex }) => ({ hex, unseen: unknown.filter((field) => distance(field.hex, hex) <= far).length }));
}
