// What a command does, taken from its events: as marks for the board. Computes nothing itself.
import type { BattleState, SquadId } from "../../core/battle/state.ts";
import type { GameEvent } from "../../core/commands.ts";
import type { Hex } from "../../core/hex.ts";

export type PreviewMarks = {
  /** Ways that squads take, start and goal included. */
  readonly paths: readonly { readonly squad: SquadId; readonly hexes: readonly Hex[] }[];
  readonly health: readonly { readonly squad: SquadId; readonly before: number; readonly after: number }[];
  /** Hexes that are struck or changed. */
  readonly area: readonly Hex[];
};

/** Without what follows on its own, such as the poison of whoever acts next: that is not the doing of the command. */
export function ownEvents(events: readonly GameEvent[]): readonly GameEvent[] {
  const end = events.findIndex(({ type }) => type === "roundStarted" || type === "turnStarted");
  return end < 0 ? events : events.slice(0, end);
}

export function previewMarks(battle: BattleState, events: readonly GameEvent[]): PreviewMarks {
  const paths: { squad: SquadId; hexes: readonly Hex[] }[] = [];
  const after = new Map<SquadId, number>();
  const area: Hex[] = [];
  for (const event of events) {
    switch (event.type) {
      case "squadMoved":
        paths.push({ squad: event.squad, hexes: event.path });
        break;
      case "squadShoved":
        paths.push({ squad: event.target, hexes: event.path });
        break;
      case "squadHit":
      case "squadHealed":
        after.set(event.target, event.health);
        break;
      case "squadFell":
      case "poisonHurt":
        after.set(event.squad, event.health);
        break;
      case "areaStruck":
        area.push(...event.hexes);
        break;
      case "terrainChanged":
        area.push(event.hex);
        break;
    }
  }
  const health = battle.squads.flatMap(({ id, health: before }) => {
    const left = after.get(id);
    return left === undefined ? [] : [{ squad: id, before, after: left }];
  });
  return { paths, health, area };
}
