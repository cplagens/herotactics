// Where a hero could go and what that is worth (ARCHITECTURE §6). Everything is rated by the same measure, then divided
// by the way: near and good beats far and splendid.
import { distance, type Hex, hexKey, neighbours, sameHex } from "../../core/hex.ts";
import { findDef, findSkill, heroDefOf, type Rules, unitDef } from "../../core/rules.ts";
import { MAX_SQUADS, offersOf } from "../../core/world/city.ts";
import { canPay, purseOf } from "../../core/world/economy.ts";
import { heroReach, isHostile, marchOf } from "../../core/world/move.ts";
import {
  findOn,
  guardOn,
  type Hero,
  heroOn,
  originalFields,
  outpostOn,
  type WorldState,
} from "../../core/world/state.ts";
import { canFeed } from "./cities.ts";
import { hurtsTomorrow } from "./danger.ts";
import { armyOf, mightOf, oddsOf } from "./might.ts";
import { choiceWorth, HORIZON, worthOf } from "./worth.ts";

export type Goal = { readonly hex: Hex; readonly rating: number; readonly reason: string };

/** Percent of the might of the enemy that is needed to attack. Measured: at 150 almost every battle is won. */
const ODDS = 170;
/** For each percent of missing health, and for each squad that could be hired. */
const WOUND = 4;
const HIRE = 90;
/** For each hex that has never been seen. */
const UNSEEN = 4;
const BATTLE = 20;
/** A night on ground that hurts everyone: worth it for an outpost, not for a look around. */
const BAD_NIGHT = 150;

/** Every place worth going to, the best first. The hex of the hero itself means: stay. */
export function goalsFor(rules: Rules, world: WorldState, hero: Hero): Goal[] {
  const reached = heroReach(rules, world, hero);
  const march = marchOf(rules, world, hero);
  const might = mightOf(rules, armyOf(hero));
  const goals: Goal[] = [];
  const add = (hex: Hex, value: number, reason: string) => {
    const way = sameHex(hex, hero.hex) ? 0 : reached.get(hexKey(hex))?.cost;
    if (way === undefined || value <= 0) return;
    const price = way > 0 && way <= hero.moves && hurtsTomorrow(rules, world, hero, hex) ? BAD_NIGHT : 0;
    if (value <= price) return;
    goals.push({ hex, rating: Math.floor(((value - price) * 100 * march) / (march + way)), reason });
  };

  /** What it brings to beat whoever stands there, null if they are too strong. */
  const prize = (hex: Hex): number | null => {
    const guard = guardOn(world, hex);
    if (!guard) return 0;
    if (oddsOf(might, mightOf(rules, guard.squads)) < ODDS) return null;
    return worthOf(rules, guard.reward) + BATTLE;
  };

  const wounds = woundsOf(rules, hero);
  for (const { hex, outpost, owner } of world.outposts) {
    const won = prize(hex);
    if (owner === hero.faction || won === null) continue;
    const def = rules.outposts.find(({ id }) => id === outpost);
    add(hex, worthOf(rules, def?.income ?? {}) * HORIZON + won, "take an outpost");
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
  for (const city of world.cities) {
    if (city.faction !== hero.faction) continue;
    const guest = heroOn(world, city.hex);
    if (guest && guest.id !== hero.id) continue;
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
