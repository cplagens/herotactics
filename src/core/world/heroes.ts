// More than one hero (GAME_DESIGN §5): who enters the service of a faction, and squads that change their leader.
import type { HeroDef } from "../../story/types.ts";
import type { RuleError } from "../commands.ts";
import { distance, type Hex } from "../hex.ts";
import { heroDefOf, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { MAX_SQUADS, ownCity } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { canPay, change, minus, purseOf } from "./economy.ts";
import { ownHero } from "./move.ts";
import { explore } from "./sight.ts";
import { type City, changeHero, findHero, type Hero, type HeroId, heroOn, type WorldState } from "./state.ts";

export const MAX_HEROES = 4;

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** Heroes of a faction, on the map or on their way back. */
export const heroesOf = (world: WorldState, faction: FactionId): Hero[] =>
  [...world.heroes, ...world.away.map(({ hero }) => hero)].filter((hero) => hero.faction === faction);

/** Everyone who could still be hired by the owner of this city: each of them there is only once. */
export function candidatesFor(rules: Rules, world: WorldState, { faction }: City): HeroDef[] {
  const there = heroesOf(world, faction);
  if (there.length >= MAX_HEROES) return [];
  return rules.heroes.filter(
    ({ id, faction: own, cost }) => cost && own === faction && !there.some(({ unit }) => unit === id),
  );
}

export function hireRefusal(rules: Rules, world: WorldState, city: City, unit: string): RuleError | null {
  const candidate = candidatesFor(rules, world, city).find(({ id }) => id === unit);
  if (!candidate) return "notOffered";
  if (heroOn(world, city.hex)) return "heroInTheWay";
  return canPay(purseOf(world, city.faction), candidate.cost ?? {}) ? null : "tooPoor";
}

/** Without squads, and ready to go tomorrow. */
export function hireHero(rules: Rules, before: WorldState, hex: Hex, unit: string): Step | RuleError {
  const city = ownCity(before, hex);
  if (!city) return "noCity";
  const refusal = hireRefusal(rules, before, city, unit);
  if (refusal) return refusal;
  const { faction } = city;
  const { cost = {}, health } = heroDefOf(rules, unit);
  const id = `s${before.nextId}`;
  const hero: Hero = {
    id,
    unit,
    faction,
    hex: city.hex,
    moves: 0,
    health,
    experience: 0,
    skills: [],
    squads: [],
  };
  const paid = change(before, faction, minus(cost));
  const world = explore(
    rules,
    { ...paid, heroes: [...paid.heroes, hero], nextId: before.nextId + 1 },
    faction,
  );
  const revealed = world.explored[faction] !== before.explored[faction];
  return { world, events: [{ type: "heroHired", faction, hero: id, unit, revealed }] };
}

/** Own heroes who stand next to this one and have room for a squad. */
export const takersFor = (world: WorldState, giver: Hero): Hero[] =>
  world.heroes.filter((hero) => handOverRefusal(giver, hero) === null);

function handOverRefusal(from: Hero, to: Hero): RuleError | null {
  if (from.id === to.id || from.faction !== to.faction) return "noHero";
  if (distance(from.hex, to.hex) !== 1) return "outOfRange";
  return to.squads.length >= MAX_SQUADS ? "armyFull" : null;
}

export function handOver(world: WorldState, from: HeroId, squadId: string, to: HeroId): Step | RuleError {
  const [giver, taker] = [ownHero(world, from), findHero(world, to)];
  if (!giver || !taker) return "noHero";
  const squad = giver.squads.find(({ id }) => id === squadId);
  if (!squad) return "noSquad";
  const refusal = handOverRefusal(giver, taker);
  if (refusal) return refusal;
  const left = changeHero(world, from, { squads: giver.squads.filter((one) => one !== squad) });
  return {
    world: changeHero(left, to, { squads: [...taker.squads, squad] }),
    events: [
      { type: "squadHandedOver", faction: giver.faction, hero: from, unit: squad.unit, to: taker.unit },
    ],
  };
}
