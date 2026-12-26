// What a faction may know of a game (ARCHITECTURE §5). Interface and AI get nothing but this.
import type { BattleState } from "./battle/state.ts";
import { strikesSeen } from "./battle/strikes.ts";
import type { GameEvent } from "./commands.ts";
import { isWorldEvent } from "./commands.ts";
import { type Hex, hexKey } from "./hex.ts";
import { createRng, seedRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { FactionId, GameState } from "./state.ts";
import { knownWorld } from "./world/known.ts";
import { inSight } from "./world/sight.ts";

export type PlayerView = GameState;

/**
 * Hides the random numbers, or a preview or an AI could know the luck of a hit beforehand. In their place come others
 * that depend on them, for the mistakes of the AI. Of the world map, it leaves what the faction knows
 * (`knownWorld`). Everyone in a battle sees all of it but the stones that fall
 * later than this round, others on the world map nothing.
 */
export function viewFor(rules: Rules, state: GameState, faction: FactionId): PlayerView {
  const { battle } = state;
  return {
    ...state,
    random: seedRng(createRng(state.random).int(2 ** 32), "view"),
    world: state.world && knownWorld(rules, state.world, faction),
    battle: state.battle && (!state.world || fights(state.battle, faction)) ? seen(battle) : null,
  };
}

const seen = (battle: BattleState | null): BattleState | null =>
  battle?.strikes ? { ...battle, strikes: strikesSeen(battle.strikes, battle.round) } : battle;

const fights = ({ sides }: BattleState, faction: FactionId) =>
  sides.attacker === faction || sides.defender === faction;

/**
 * What `faction` hears of a command, given the state before it. Everything about its own doings; of others only what
 * happened in sight, and of a walk only the part that did.
 */
export function eventsFor(
  rules: Rules,
  { world, battle }: GameState,
  events: readonly GameEvent[],
  faction: FactionId,
): readonly GameEvent[] {
  if (!world) return events;
  const takesPart = battle !== null && fights(battle, faction);
  const told = events.filter((event) => (isWorldEvent(event) ? event.faction === faction : takesPart));
  if (told.length === events.length) return events;
  const seen = inSight(rules, world, faction);
  const sees = (hex: Hex) => seen.has(hexKey(hex));
  const fought = events.some((event) => event.type === "battleSettled" && event.faction === faction);
  return events.flatMap((event): GameEvent[] => {
    if (told.includes(event)) return [event];
    if (!isWorldEvent(event)) return [];
    switch (event.type) {
      case "heroMoved": {
        const path = event.path.filter(sees);
        return path.length > 0 ? [{ ...event, path }] : [];
      }
      case "treatyOffered":
      case "tributePaid":
        return event.to === faction ? [event] : [];
      case "offerRefused":
        return event.from === faction ? [event] : [];
      case "treatyMade":
      case "treatyBroken":
      case "surrendered":
      case "ritualBegun":
      case "ritualBroken":
      case "factionFell":
      case "gameWon":
        return [event];
      case "outpostTaken":
        return sees(event.hex) ? [event] : [];
      case "cityTaken":
        if (event.from === faction || sees(event.hex)) return [event];
        return [{ type: "rumour", faction: event.faction, of: "cityTaken", from: event.from }];
      case "heroRouted":
        // Whoever was in that battle knows it better
        return fought ? [] : [{ type: "rumour", faction: event.faction, of: "heroRouted" }];
      case "battleStarted":
        return event.against === faction || sees(event.hex) ? [event] : [];
      default:
        return [];
    }
  });
}
