// Turns and days (GAME_DESIGN §4.1).
import { heroDefOf, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import type { WorldState } from "./state.ts";

export function endDay(
  rules: Rules,
  world: WorldState,
): { readonly world: WorldState; readonly events: readonly WorldEvent[] } {
  const next = world.factions[world.factions.indexOf(world.turn) + 1];
  const turn = next ?? (world.factions[0] as FactionId);
  return startTurn(rules, { ...world, turn, day: next ? world.day : world.day + 1 });
}

/** What happens at the start of the turn of a faction, before it decides anything. */
function startTurn(rules: Rules, world: WorldState) {
  const { turn: faction, day } = world;
  const heroes = world.heroes.map((hero) =>
    hero.faction === faction ? { ...hero, moves: heroDefOf(rules, hero.unit).march } : hero,
  );
  const events: WorldEvent[] = [{ type: "dayStarted", faction, day }];
  return { world: { ...world, heroes }, events };
}
