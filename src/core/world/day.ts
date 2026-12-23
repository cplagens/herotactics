// Turns and days (GAME_DESIGN §4.1).
import { heroDefOf, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import { supply } from "./economy.ts";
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
  const supplied = supply(rules, before, faction);
  const heroes = supplied.world.heroes.map((hero) =>
    hero.faction === faction ? { ...hero, moves: heroDefOf(rules, hero.unit).march } : hero,
  );
  return { world: { ...supplied.world, heroes }, events: [began, ...supplied.events] };
}
