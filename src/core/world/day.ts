// Turns and days (GAME_DESIGN §4.1).
import type { Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { cityMorning, rested } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { supply } from "./economy.ts";
import { marchOf } from "./move.ts";
import { explore } from "./sight.ts";
import type { WorldState } from "./state.ts";

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

export function endDay(rules: Rules, world: WorldState): Step {
  const next = world.factions[world.factions.indexOf(world.turn) + 1];
  const turn = next ?? (world.factions[0] as FactionId);
  return startTurn(rules, { ...world, turn, day: next ? world.day : world.day + 1 });
}

/** What happens at the start of the turn of a faction, before it decides anything. */
function startTurn(rules: Rules, before: WorldState): Step {
  const { turn: faction, day } = before;
  const began: WorldEvent = { type: "dayStarted", faction, day };
  // On the first day everyone has what the world gives them, whoever begins
  if (day === 1) return { world: before, events: [began] };
  // First the buildings, so that a new one counts from its first morning
  const built = cityMorning(before);
  const supplied = supply(rules, built.world, faction);
  const heroes = supplied.world.heroes.map((hero) =>
    hero.faction === faction
      ? { ...rested(rules, supplied.world, hero), moves: marchOf(rules, supplied.world, hero) }
      : hero,
  );
  const world = explore(rules, { ...supplied.world, heroes }, faction);
  return { world, events: [began, ...built.events, ...supplied.events] };
}
