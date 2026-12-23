// Commands on the world map: checks and effects.
import type { RuleError } from "../commands.ts";
import type { Rules } from "../rules.ts";
import type { WorldCommand, WorldEvent } from "./commands.ts";
import { endDay } from "./day.ts";
import { heroPathsToday, ownHero, walk } from "./move.ts";
import type { WorldState } from "./state.ts";

type WorldResult =
  | { readonly ok: true; readonly world: WorldState; readonly events: readonly WorldEvent[] }
  | { readonly ok: false; readonly reason: RuleError };

const answer = (
  result: { readonly world: WorldState; readonly events: readonly WorldEvent[] } | RuleError,
): WorldResult => (typeof result === "string" ? { ok: false, reason: result } : { ok: true, ...result });

export function applyWorld(rules: Rules, world: WorldState, command: WorldCommand): WorldResult {
  switch (command.type) {
    case "moveHero": {
      const hero = ownHero(world, command.hero);
      return answer(hero ? walk(rules, world, hero, command.path) : "noHero");
    }
    case "endDay":
      return answer(endDay(rules, world));
  }
}

/** Everything the faction whose turn it is can do today, in a fixed order. */
export function legalWorldCommands(rules: Rules, world: WorldState): WorldCommand[] {
  const own = world.heroes.filter(({ faction }) => faction === world.turn);
  return [
    ...own.flatMap((hero) =>
      heroPathsToday(rules, world, hero).map(
        ({ hexes }): WorldCommand => ({ type: "moveHero", hero: hero.id, path: hexes }),
      ),
    ),
    { type: "endDay" },
  ];
}
