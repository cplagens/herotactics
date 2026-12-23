// From the world map into a battle and back (GAME_DESIGN §5): who fights where, and what is left of them afterwards.

import type { Amounts } from "../../story/types.ts";
import { type BattleState, isStanding, type Side, startBattle } from "../battle/state.ts";
import { readMap } from "../map.ts";
import { type Rules, unitDef } from "../rules.ts";
import { healed, REST } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { deploy } from "./deploy.ts";
import { change } from "./economy.ts";
import { lessonOf, levelOf, skillSum, taught } from "./learning.ts";
import { enter, marchOf } from "./move.ts";
import {
  type ArmySquad,
  changeHero,
  clashOf,
  fieldAt,
  type Hero,
  heroOn,
  mapOf,
  type WorldState,
} from "./state.ts";

/** Days until a routed hero is back. */
export const RECOVERY = 5;

/** Until one is back who has lost a hex but still stands: they have to find their way around the enemy. */
export const FLIGHT = 2;

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

const heroAsSquad = ({ id, unit, health }: Hero) => ({ id, unit, health });

/** The hero attacks. Which board it is depends on the ground they fight for. */
export function clashBattle(rules: Rules, world: WorldState): BattleState {
  const clash = clashOf(world);
  if (!clash || !world.clash) throw new Error("Nobody fights");
  const { hero, defence } = clash;
  const { guard, host, militia } = defence;
  const terrain = fieldAt(rules, world, world.clash.hex)?.terrain ?? "";
  const id = mapOf(rules, world).grounds[terrain];
  const map = rules.maps.find((one) => one.id === id);
  if (!map) throw new Error(`World ${world.id} has no battle map for "${terrain}"`);
  const board = readMap(map);
  /** What a hero has learned helps their own squads, not the militia beside them. */
  const side = (side: Side, leader: Hero | null, others: readonly ArmySquad[]) => {
    const own = leader ? [heroAsSquad(leader), ...leader.squads] : [];
    const led = new Set(own.map((one) => one.id));
    const [shield, power] = leader
      ? [skillSum(rules, leader, "shield"), skillSum(rules, leader, "power")]
      : [0, 0];
    return deploy(rules, board, side, [...own, ...others]).map((one) =>
      led.has(one.id) ? { ...one, shield, power: one.id === leader?.id ? power : 0 } : one,
    );
  };
  return startBattle(rules, {
    board,
    sides: {
      attacker: { faction: hero.faction, squads: side("attacker", hero, []) },
      defender: {
        faction: defence.faction,
        squads: side("defender", host, [...(guard?.squads ?? []), ...militia]),
      },
    },
  });
}

/** What the battle has done to both. An attacker who wins stands where they wanted to go. */
export function settle(rules: Rules, before: WorldState, battle: BattleState): Step {
  const clash = clashOf(before);
  if (!clash || !before.clash) throw new Error("Nobody has fought");
  const { hex } = before.clash;
  const { hero, defence } = clash;
  const { guard, host, faction: defender } = defence;
  const won = battle.winner === "attacker";
  const reward = won ? (guard?.reward ?? {}) : {};
  const attack = aftermath(rules, battle, "attacker", hero, reward);
  const events = [...attack.events];
  let world = replaced(change({ ...before, clash: null }, hero.faction, reward), hero, attack.hero);

  if (host) {
    const defended = aftermath(rules, battle, "defender", host, {});
    events.push(...defended.events);
    world = replaced(world, host, defended.hero);
  } else if (guard) {
    // Whoever has joined them goes again, unless nobody else is left to hold the place
    const own = survivors(battle, guard.squads, 0);
    const left = { ...guard, squads: own.length > 0 ? own : survivors(battle, before.clash.militia, 0) };
    const guards = world.guards.flatMap((one) => (one.id !== guard.id ? [one] : won ? [] : [left]));
    world = { ...world, guards };
  } else {
    events.push({
      type: "battleSettled",
      faction: defender,
      hero: null,
      won: !won,
      lost: [],
      reward: {},
    });
  }
  if (!won) return { world, events };
  const entered = enter(rules, world, hero, hex, hero.moves);
  const path = [hero.hex, hex];
  events.push({
    type: "heroMoved",
    faction: hero.faction,
    hero: hero.id,
    path,
    moves: hero.moves,
    revealed: true,
  });
  return { world: entered.world, events: [...events, ...entered.events] };
}

/** What has become of a hero and their squads. `days`: how long they are away, null if they stay on the map. */
type Fate = { readonly hero: Hero; readonly days: number | null };

function aftermath(
  rules: Rules,
  battle: BattleState,
  side: Side,
  before: Hero,
  reward: Amounts,
): { readonly hero: Fate; readonly events: readonly WorldEvent[] } {
  const { faction, id, unit } = before;
  const won = battle.winner === side;
  // Whoever holds the field finds the routed ones again
  const least = won ? 1 : 0;
  const squads = survivors(battle, before.squads, least);
  const kept = new Set(squads.map((squad) => squad.id));
  const lost = before.squads.filter((squad) => !kept.has(squad.id)).map((squad) => squad.unit);
  const health = Math.max(least, healthIn(battle, before));
  const lesson = lessonOf(rules, battle, side);
  const stood = new Set(battle.squads.filter(isStanding).map((squad) => squad.id));
  const events: WorldEvent[] = [{ type: "battleSettled", faction, hero: id, won, lost, reward }];
  const hero = taught(rules, { ...before, health, squads }, lesson, stood);
  if (hero.experience > before.experience) {
    const level = levelOf(hero) > levelOf(before) ? levelOf(hero) : null;
    events.push({ type: "experienceGained", faction, hero: id, unit, amount: lesson, level });
  }
  // An attacker who has lost stands where they came from, a defender has nowhere to stay
  const days = health === 0 ? RECOVERY : won || side === "attacker" ? null : FLIGHT;
  if (days !== null) events.push({ type: "heroRouted", faction, hero: id, unit, days });
  return { hero: { hero, days }, events };
}

const healthIn = (battle: BattleState, { id, health }: { readonly id: string; readonly health: number }) =>
  battle.squads.find((squad) => squad.id === id)?.health ?? health;

const survivors = (battle: BattleState, squads: readonly ArmySquad[], least: number): ArmySquad[] =>
  squads
    .map((squad) => ({ ...squad, health: Math.max(least, healthIn(battle, squad)) }))
    .filter(({ health }) => health > 0);

function replaced(world: WorldState, before: Hero, { hero, days }: Fate): WorldState {
  if (days === null) return changeHero(world, before.id, hero);
  const heroes = world.heroes.filter(({ id }) => id !== before.id);
  return { ...world, heroes, away: [...world.away, { hero, days }] };
}

/** Heroes who were routed or fled come back into a city of their own, as soon as one has room. */
export function heroesReturn(rules: Rules, before: WorldState): Step {
  const { turn: faction } = before;
  const events: WorldEvent[] = [];
  let world: WorldState = { ...before, away: [] };
  for (const one of before.away) {
    const days = one.hero.faction === faction ? one.days - 1 : one.days;
    const city = world.cities.find((city) => city.faction === faction && !heroOn(world, city.hex));
    if (one.hero.faction !== faction || days > 0 || !city) {
      world = { ...world, away: [...world.away, { ...one, days: Math.max(1, days) }] };
      continue;
    }
    const hero = { ...one.hero, hex: city.hex, moves: marchOf(rules, world, one.hero) };
    world = { ...world, heroes: [...world.heroes, hero] };
    events.push({ type: "heroReturned", faction, hero: hero.id, unit: hero.unit });
  }
  return { world, events };
}

/** A new day for everyone who guards something. Their routed squads do not come back. */
export function guardsRest(rules: Rules, world: WorldState): WorldState {
  const hurt = ({ unit, health }: ArmySquad) => health < unitDef(rules, unit).health;
  if (!world.guards.some(({ squads }) => squads.some(hurt))) return world;
  const guards = world.guards.map((guard) => ({
    ...guard,
    squads: guard.squads.map((squad) => healed(rules, squad, REST)),
  }));
  return { ...world, guards };
}
