// What a faction may know of a game (ARCHITECTURE §5). Interface and AI get nothing but this.
import type { BattleState } from "./battle/state.ts";
import type { GameEvent } from "./commands.ts";
import { isWorldEvent } from "./commands.ts";
import { hexKey } from "./hex.ts";
import { createRng, seedRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { FactionId, GameState } from "./state.ts";
import { inSight } from "./world/sight.ts";
import type { WorldState } from "./world/state.ts";

export type PlayerView = GameState;

/**
 * Hides the random numbers, or a preview or an AI could know the luck of a hit beforehand. In their place come others
 * that depend on them, for the mistakes of the AI. Of the world map, it leaves what the faction has explored and who
 * is in sight. Everyone in a battle sees all of it, others on the world map nothing.
 */
export function viewFor(rules: Rules, state: GameState, faction: FactionId): PlayerView {
  return {
    ...state,
    random: seedRng(createRng(state.random).int(2 ** 32), "view"),
    world: state.world && worldFor(rules, state.world, faction),
    battle: state.battle && (!state.world || fights(state.battle, faction)) ? state.battle : null,
  };
}

const fights = ({ sides }: BattleState, faction: FactionId) =>
  sides.attacker === faction || sides.defender === faction;

function worldFor(rules: Rules, world: WorldState, faction: FactionId): WorldState {
  const seen = inSight(rules, world, faction);
  const known = new Set(world.explored[faction] ?? []);
  return {
    ...world,
    heroes: world.heroes.filter((hero) => hero.faction === faction || seen.has(hexKey(hero.hex))),
    // From others one sees that there is a city, not what goes on inside
    cities: world.cities.flatMap((city) => {
      if (city.faction === faction) return [city];
      return known.has(hexKey(city.hex)) ? [{ ...city, buildings: [], site: null, recruited: false }] : [];
    }),
    outposts: world.outposts.filter(({ hex }) => known.has(hexKey(hex))),
    guards: world.guards.filter(({ hex }) => known.has(hexKey(hex))),
    finds: world.finds.filter(({ hex }) => known.has(hexKey(hex))),
    away: world.away.filter(({ hero }) => hero.faction === faction),
    purses: { [faction]: world.purses[faction] ?? {} },
    explored: { [faction]: world.explored[faction] ?? [] },
  };
}

/** Of what others do on the world map, nothing is told yet: what is in sight afterwards shows in the view. */
export function eventsFor(events: readonly GameEvent[], faction: FactionId): readonly GameEvent[] {
  const told = events.filter((event) => !isWorldEvent(event) || event.faction === faction);
  return told.length === events.length ? events : told;
}
