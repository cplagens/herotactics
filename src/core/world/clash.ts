// From the world map into a battle and back (GAME_DESIGN §5): who fights where, and what is left of them afterwards.
import { type BattleState, isStanding, startBattle } from "../battle/state.ts";
import { readMap } from "../map.ts";
import { findWorld, type Rules, unitDef } from "../rules.ts";
import { healed, REST } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { deploy } from "./deploy.ts";
import { change } from "./economy.ts";
import { lessonOf, levelOf, skillSum, taught } from "./learning.ts";
import { enter, marchOf } from "./move.ts";
import {
  type ArmySquad,
  changeHero,
  fieldAt,
  findHero,
  type Guard,
  type Hero,
  heroOn,
  type WorldState,
} from "./state.ts";

/** Days until a routed hero is back. */
export const RECOVERY = 5;

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** The two who fight, null while nobody does. */
export function clashOf(world: WorldState): { readonly hero: Hero; readonly guard: Guard } | null {
  const { clash } = world;
  const hero = clash && findHero(world, clash.hero);
  const guard = clash && world.guards.find(({ id }) => id === clash.guard);
  return hero && guard ? { hero, guard } : null;
}

/** The hero attacks. Which board it is depends on the ground they fight for. */
export function clashBattle(rules: Rules, world: WorldState): BattleState {
  const clash = clashOf(world);
  if (!clash) throw new Error("Nobody fights");
  const { hero, guard } = clash;
  const terrain = fieldAt(rules, world, guard.hex)?.terrain ?? "";
  const id = findWorld(rules, world.id).grounds[terrain];
  const map = rules.maps.find((one) => one.id === id);
  if (!map) throw new Error(`World ${world.id} has no battle map for "${terrain}"`);
  const board = readMap(map);
  const { faction, unit, health } = hero;
  const army = deploy(rules, board, "attacker", [{ id: hero.id, unit, health }, ...hero.squads]);
  const [shield, power] = [skillSum(rules, hero, "shield"), skillSum(rules, hero, "power")];
  return startBattle(rules, {
    board,
    sides: {
      attacker: {
        faction,
        squads: army.map((one) => ({ ...one, shield, power: one.id === hero.id ? power : 0 })),
      },
      defender: { faction: guard.faction, squads: deploy(rules, board, "defender", guard.squads) },
    },
  });
}

/** What the battle has done to both. The winner stands where they wanted to go. */
export function settle(rules: Rules, before: WorldState, battle: BattleState): Step {
  const clash = clashOf(before);
  if (!clash) throw new Error("Nobody has fought");
  const { hero, guard } = clash;
  const { faction } = hero;
  const won = battle.winner === "attacker";
  const left = new Map(battle.squads.map(({ id, health }) => [id, health]));
  const healthOf = ({ id, health }: { readonly id: string; readonly health: number }) =>
    left.get(id) ?? health;
  // Whoever holds the field finds the routed ones again
  const least = won ? 1 : 0;
  const after = (squads: readonly ArmySquad[], minimum: number) =>
    squads
      .map((squad) => ({ ...squad, health: Math.max(minimum, healthOf(squad)) }))
      .filter(({ health }) => health > 0);
  const squads = after(hero.squads, least);
  const kept = new Set(squads.map(({ id }) => id));
  const lost = hero.squads.filter(({ id }) => !kept.has(id)).map(({ unit }) => unit);
  const health = Math.max(least, healthOf(hero));
  const lesson = lessonOf(rules, battle, "attacker");
  const stood = new Set(battle.squads.filter(isStanding).map(({ id }) => id));
  const events: WorldEvent[] = [
    { type: "battleSettled", faction, hero: hero.id, won, lost, reward: won ? guard.reward : {} },
  ];
  const world: WorldState = { ...before, clash: null };
  const home = taught(rules, { ...hero, health, squads }, lesson, stood);
  if (home.experience > hero.experience) {
    const level = levelOf(home) > levelOf(hero) ? levelOf(home) : null;
    const { id, unit } = hero;
    events.push({ type: "experienceGained", faction, hero: id, unit, amount: lesson, level });
  }
  if (won) {
    const guards = world.guards.filter(({ id }) => id !== guard.id);
    const paid = change({ ...changeHero(world, hero.id, home), guards }, faction, guard.reward);
    const entered = enter(rules, paid, home, guard.hex, hero.moves);
    const path = [hero.hex, guard.hex];
    events.push({ type: "heroMoved", faction, hero: hero.id, path, moves: hero.moves, revealed: true });
    return { world: entered.world, events: [...events, ...entered.events] };
  }
  const guards = world.guards.map((one) =>
    one.id === guard.id ? { ...one, squads: after(one.squads, 0) } : one,
  );
  if (health > 0) return { world: { ...changeHero(world, hero.id, home), guards }, events };
  events.push({ type: "heroRouted", faction, hero: hero.id, unit: hero.unit, days: RECOVERY });
  const heroes = world.heroes.filter(({ id }) => id !== hero.id);
  return {
    world: { ...world, heroes, guards, away: [...world.away, { hero: home, days: RECOVERY }] },
    events,
  };
}

/** Routed heroes come back into a city of their own, as soon as one has room. */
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
