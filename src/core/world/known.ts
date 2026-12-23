// The world map as a faction knows it (GAME_DESIGN §4.2): the ground it has explored, places as it has last seen them,
// and whoever is in sight now. The rules check the plans of a faction against this, so that a refusal tells nothing
// new, and interface and AI get nothing else (`viewFor`).
import { hexKey } from "../hex.ts";
import type { Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { inSight, memoryOf } from "./sight.ts";
import { clashOf, type WorldState } from "./state.ts";

/** Of what is already such a view, the same view comes back. */
export function knownWorld(rules: Rules, world: WorldState, faction: FactionId): WorldState {
  const seen = inSight(rules, world, faction);
  const memory = memoryOf(world, faction);
  const clash = clashOf(world);
  return {
    ...world,
    clash: clash && [clash.hero.faction, clash.defence.faction].includes(faction) ? world.clash : null,
    heroes: world.heroes.filter((hero) => hero.faction === faction || seen.has(hexKey(hero.hex))),
    cities: [
      ...world.cities.filter((city) => city.faction === faction),
      ...memory.cities.filter((city) => city.faction !== faction),
    ],
    outposts: memory.outposts,
    guards: memory.guards,
    finds: memory.finds,
    // Treaties are no secret, offers are
    offers: world.offers.filter(({ from, to }) => from === faction || to === faction),
    gifts: world.gifts.filter(({ by, to }) => by === faction || to === faction),
    away: world.away.filter(({ hero }) => hero.faction === faction),
    purses: { [faction]: world.purses[faction] ?? {} },
    explored: { [faction]: world.explored[faction] ?? [] },
    remembered: { [faction]: memory },
  };
}
