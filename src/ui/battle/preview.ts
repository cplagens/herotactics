// What a command does, taken from what can be foreseen: as marks for the board. Computes nothing itself.
import type { Foreseen, Span } from "../../core/battle/foresee.ts";
import type { BattleState, SquadId } from "../../core/battle/state.ts";
import type { Hex } from "../../core/hex.ts";

export type PreviewMarks = {
  /** Ways that squads take, start and goal included. */
  readonly paths: readonly { readonly squad: SquadId; readonly hexes: readonly Hex[] }[];
  /** Ways that obstacles roll. */
  readonly rolls: readonly (readonly Hex[])[];
  /** `after` from the least to the most health the squad can have left. */
  readonly health: readonly { readonly squad: SquadId; readonly before: number; readonly after: Span }[];
  /** Hexes that are struck or changed. */
  readonly area: readonly Hex[];
};

export function previewMarks(battle: BattleState, foreseen: readonly Foreseen[]): PreviewMarks {
  const paths: { squad: SquadId; hexes: readonly Hex[] }[] = [];
  const rolls: (readonly Hex[])[] = [];
  const after = new Map<SquadId, Span>();
  const area: Hex[] = [];
  const healthOf = (id: SquadId) => battle.squads.find((squad) => squad.id === id)?.health ?? 0;
  for (const { event, certain, span } of foreseen) {
    switch (event.type) {
      case "squadMoved":
      case "squadCarried":
        paths.push({ squad: event.squad, hexes: event.path });
        break;
      case "squadShoved":
        paths.push({ squad: event.target, hexes: event.path });
        break;
      case "squadHit": {
        const [least, most] = span?.health ?? [event.health, event.health];
        after.set(event.target, [least, certain ? most : healthOf(event.target)]);
        break;
      }
      case "squadHarmed":
      case "squadCrashed":
      case "trapSprung": {
        const [least, most] = span?.health ?? [event.health, event.health];
        const best = after.get(event.squad)?.[1] ?? healthOf(event.squad);
        after.set(event.squad, [least, certain ? most : best]);
        break;
      }
      case "squadHealed":
        after.set(event.target, [event.health, event.health]);
        break;
      case "squadFell":
      case "poisonHurt":
      case "sideRetreated":
        after.set(event.squad, [event.health, event.health]);
        break;
      case "obstacleRolled":
        rolls.push(event.path);
        break;
      case "squadPassed":
        area.push(event.from, event.to);
        break;
      case "areaStruck":
      case "obstacleBurst":
      case "engineFired":
      case "barrierRaised":
      case "groundBroke":
        area.push(...event.hexes);
        break;
      case "orderGiven":
        area.push(...battle.squads.flatMap(({ id, hex }) => (event.ready.includes(id) ? [hex] : [])));
        break;
      case "squadShielded":
      case "squadPoisoned":
        area.push(...battle.squads.flatMap(({ id, hex }) => (event.target === id ? [hex] : [])));
        break;
      case "fireSpread":
      case "groundBurnt":
        area.push(...event.hexes);
        break;
      case "leverPulled":
        area.push(...event.changed.map(({ hex }) => hex));
        break;
      case "obstacleBroken":
      case "terrainChanged":
      case "groundGave":
      case "lootTaken":
      case "captiveFreed":
      case "trapSet":
        area.push(event.hex);
        break;
    }
  }
  const health = battle.squads.flatMap(({ id, health: before }) => {
    const left = after.get(id);
    return left === undefined ? [] : [{ squad: id, before, after: left }];
  });
  return { paths, rolls, health, area };
}
