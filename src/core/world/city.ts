// Cities (GAME_DESIGN §4.5): one building at a time, one squad a day, and care for whoever rests there.
import type { BuildingDef } from "../../story/types.ts";
import type { RuleError } from "../commands.ts";
import { type Hex, hexKey, sameHex } from "../hex.ts";
import { findBuilding, findSkill, type Rules, unitDef } from "../rules.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import { canPay, change, minus, purseOf } from "./economy.ts";
import { discover } from "./sight.ts";
import { type City, changeHero, cityOn, type Hero, heroOn, type WorldState } from "./state.ts";

export const MAX_SQUADS = 6;
/** Percent of full health that everyone in an own city gets back each morning. */
export const REST = 34;

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

export const buildingsOf = (rules: Rules, city: City): BuildingDef[] =>
  city.buildings.map((id) => findBuilding(rules, id));

/** Everything this city could ever have, built or not. */
export const plansFor = (rules: Rules, city: City): BuildingDef[] =>
  rules.buildings.filter(({ faction }) => faction === city.faction);

/** Units that the buildings of a city offer, in the order of the story. */
export function offersOf(rules: Rules, city: City): string[] {
  const offered = new Set(buildingsOf(rules, city).flatMap(({ recruits = [] }) => recruits));
  return rules.units.map(({ id }) => id).filter((id) => offered.has(id));
}

/** What grows out of another building stands in the slot of that one. */
export const freeSlots = (rules: Rules, { slots, buildings, site }: City): number =>
  slots -
  [...buildings, ...(site ? [site.building] : [])].filter((id) => !findBuilding(rules, id).extends).length;

export function buildRefusal(rules: Rules, world: WorldState, city: City, id: string): RuleError | null {
  const plan = plansFor(rules, city).find((building) => building.id === id);
  if (!plan) return "notOffered";
  if (city.buildings.includes(id)) return "alreadyBuilt";
  if (city.site) return "siteBusy";
  const before = plan.extends ?? plan.needs;
  if (before && !city.buildings.includes(before)) return "needsOther";
  if (plan.extends && buildingsOf(rules, city).some((other) => other.extends === plan.extends))
    return "otherChosen";
  if (!plan.extends && freeSlots(rules, city) < 1) return "noSlot";
  return canPay(purseOf(world, city.faction), plan.cost) ? null : "tooPoor";
}

export function build(rules: Rules, world: WorldState, hex: Hex, id: string): Step | RuleError {
  const city = ownCity(world, hex);
  if (!city) return "noCity";
  const refusal = buildRefusal(rules, world, city, id);
  if (refusal) return refusal;
  const { cost, days } = findBuilding(rules, id);
  const { faction } = city;
  return {
    world: changeCity(change(world, faction, minus(cost)), hex, { site: { building: id, days } }),
    events: [{ type: "buildingBegun", faction, building: id, days }],
  };
}

export function recruitRefusal(rules: Rules, world: WorldState, city: City, unit: string): RuleError | null {
  if (!offersOf(rules, city).includes(unit)) return "notOffered";
  const hero = guestOf(world, city);
  if (!hero) return "noHeroHere";
  if (city.recruited) return "soldOut";
  if (hero.squads.length >= MAX_SQUADS) return "armyFull";
  return canPay(purseOf(world, city.faction), unitDef(rules, unit).cost ?? {}) ? null : "tooPoor";
}

/** The new squad joins the hero in the city. */
export function recruit(rules: Rules, world: WorldState, hex: Hex, unit: string): Step | RuleError {
  const city = ownCity(world, hex);
  if (!city) return "noCity";
  const refusal = recruitRefusal(rules, world, city, unit);
  const hero = guestOf(world, city);
  if (refusal || !hero) return refusal ?? "noHeroHere";
  const { faction } = city;
  const { cost = {}, health } = unitDef(rules, unit);
  const id = `s${world.nextId}`;
  const paid = changeCity(change(world, faction, minus(cost)), hex, { recruited: true });
  const squads = [...hero.squads, { id, unit, health, experience: 0 }];
  return {
    world: { ...changeHero(paid, hero.id, { squads }), nextId: world.nextId + 1 },
    events: [{ type: "squadRecruited", faction, hero: hero.id, unit }],
  };
}

/** For whoever cannot feed them any more. */
export function dismiss(world: WorldState, hero: Hero, id: string): Step | RuleError {
  const squad = hero.squads.find((one) => one.id === id);
  if (!squad) return "noSquad";
  const { faction } = hero;
  return {
    world: changeHero(world, hero.id, { squads: hero.squads.filter((one) => one !== squad) }),
    events: [{ type: "squadDismissed", faction, hero: hero.id, unit: squad.unit }],
  };
}

/** What the morning brings: work goes on, someone new can be hired. */
export function cityMorning(world: WorldState): Step {
  const events: WorldEvent[] = [];
  const cities = world.cities.map((city): City => {
    const { faction, site } = city;
    if (faction !== world.turn) return city;
    const rested = { ...city, recruited: false };
    if (!site) return rested;
    if (site.days > 1) return { ...rested, site: { ...site, days: site.days - 1 } };
    events.push({ type: "buildingFinished", faction, building: site.building });
    return { ...rested, buildings: [...city.buildings, site.building], site: null };
  });
  return { world: { ...world, cities }, events };
}

/** Hero and squads, if they woke up in one of their cities or if the hero knows how to care for them. */
export function rested(rules: Rules, world: WorldState, hero: Hero): Hero {
  const percent = careFor(rules, world, hero);
  if (percent === 0) return hero;
  return { ...healed(rules, hero, percent), squads: hero.squads.map((one) => healed(rules, one, percent)) };
}

/** Percent of full health they get back in the morning if the hero stays here. */
export function careFor(rules: Rules, world: WorldState, hero: Hero): number {
  const city = cityOn(world, hero.hex);
  const care =
    city?.faction === hero.faction
      ? REST + buildingsOf(rules, city).reduce((sum, { heal = 0 }) => sum + heal, 0)
      : 0;
  return care + hero.skills.reduce((sum, id) => sum + (findSkill(rules, id).heal ?? 0), 0);
}

/** `percent` of full health. */
export function healed<T extends { readonly unit: string; readonly health: number }>(
  rules: Rules,
  one: T,
  percent: number,
): T {
  const most = unitDef(rules, one.unit).health;
  return { ...one, health: Math.min(most, one.health + Math.ceil((most * percent) / 100)) };
}

function changeCity(world: WorldState, hex: Hex, value: Partial<City>): WorldState {
  const cities = world.cities.map((city) => (sameHex(city.hex, hex) ? { ...city, ...value } : city));
  return { ...world, cities };
}

/** So many squads defend a city at most, those of a hero included: a battlefield is small. */
export const DEFENDERS = 8;

/** The unit that a building adds to the militia of its city. What grows out of another one adds nobody. */
export const watchOf = ({ militia, recruits = [], extends: base }: BuildingDef): string | undefined =>
  base ? undefined : (militia ?? recruits[0]);

/**
 * Who defends a city besides a hero: for each building that offers units a squad of its first one, and one more for the
 * first building, or of the simplest kind if nothing is built yet. Gone after the battle, and there again for the next.
 */
export function militiaOf(rules: Rules, city: City, others: number): string[] {
  const firstOf = (plans: readonly BuildingDef[]) => plans.flatMap((plan) => watchOf(plan) ?? []);
  const units = firstOf(buildingsOf(rules, city));
  const one = units[0] ?? firstOf(plansFor(rules, city))[0];
  return [...(one ? [one] : []), ...units].slice(0, Math.max(0, DEFENDERS - others));
}

/** The buildings stand and work for the new owner. What was under construction is lost. */
export function takeCity(world: WorldState, { hex, faction: before }: City, faction: FactionId): WorldState {
  // Nobody hires on the day of the battle
  const taken = changeCity(world, hex, { faction, site: null, recruited: true });
  // Nobody plays a neutral owner, so nobody has to hear of it
  if (!world.factions.includes(before)) return taken;
  return discover(taken, before, new Set([hexKey(hex)]));
}

/** The hero who could take in new squads. */
export function guestOf(world: WorldState, city: City): Hero | null {
  const hero = heroOn(world, city.hex);
  return hero?.faction === city.faction ? hero : null;
}

export function ownCity(world: WorldState, hex: Hex): City | null {
  const city = cityOn(world, hex);
  return city?.faction === world.turn ? city : null;
}
