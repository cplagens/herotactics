// What the events of a battle leave behind on the board, before the next state of the game has the last word.
import { afterBoon } from "../core/battle/boons.ts";
import { afterFreeing } from "../core/battle/captive.ts";
import { withTerrain } from "../core/battle/closing.ts";
import { afterFiring } from "../core/battle/engine.ts";
import { cleared, withFire } from "../core/battle/fire.ts";
import { circlesOf, leaderOf } from "../core/battle/goal.ts";
import { afterLoot } from "../core/battle/loot.ts";
import { afterOrder } from "../core/battle/orders.ts";
import { afterReserves } from "../core/battle/reserves.ts";
import type { Changed } from "../core/battle/rhythm.ts";
import { type BattleState, changeSquad, findSquad, type Side, type SquadId } from "../core/battle/state.ts";
import { afterWave } from "../core/battle/waves.ts";
import type { BattleEvent } from "../core/commands.ts";
import { distance, type Hex, hexKey } from "../core/hex.ts";
import type { Amounts } from "../story/types.ts";

/** `loot`: what the number counts, if it is not health. Only the story has a word for it. */
export type Label = { readonly hex: Hex; readonly text: string; readonly loot?: Amounts };
export const labelText = ({ text, loot }: Label, lootText?: (loot: Amounts) => string): string =>
  loot && lootText ? lootText(loot) : text;

/** What the board shows after the event. Leaves out what cannot be seen, such as who has already countered. */
export function afterEvent(battle: BattleState, event: BattleEvent): BattleState {
  switch (event.type) {
    case "squadMoved":
    case "squadCarried":
      return changeSquad(battle, event.squad, { hex: event.path.at(-1) as Hex });
    case "squadShoved":
      return changeSquad(battle, event.target, { hex: event.path.at(-1) as Hex });
    case "squadPassed":
      return changeSquad(battle, event.squad, { hex: event.to });
    case "squadHit":
      return lose(battle, event.target, event);
    case "squadFell": {
      const hex = event.deep ? findSquad(battle, event.squad)?.hex : undefined;
      return lose(hex ? cleared(battle, hex) : battle, event.squad, event);
    }
    case "squadHarmed":
    case "squadCrashed":
      return lose(battle, event.squad, event);
    case "poisonHurt": {
      const poison = findSquad(battle, event.squad)?.poison;
      return changeSquad(battle, event.squad, {
        health: event.health,
        poison: poison && poison.turns > 1 ? { ...poison, turns: poison.turns - 1 } : null,
      });
    }
    case "squadHealed":
      return changeSquad(battle, event.target, { health: event.health });
    case "squadShielded":
      return changeSquad(battle, event.target, { shield: event.shield });
    case "squadPoisoned":
      return changeSquad(battle, event.target, { poison: { damage: event.damage, turns: event.turns } });
    case "spellCast":
      return changeSquad(battle, event.squad, { power: event.power });
    case "terrainChanged": {
      const key = hexKey(event.hex);
      const field = battle.board[key];
      if (!field) return battle;
      return { ...battle, board: { ...battle.board, [key]: { ...field, terrain: event.to } } };
    }
    case "groundGave":
      return { ...battle, board: withTerrain(battle.board, [event.hex], event.to) };
    case "groundBroke":
    case "ringClosed":
      if (event.to === null) return battle;
      return { ...battle, board: withTerrain(battle.board, event.hexes, event.to) };
    case "groundBurnt":
      return { ...battle, board: withTerrain(battle.board, event.hexes, event.to) };
    case "stonesFell":
      return { ...battle, board: withTerrain(battle.board, event.changed, event.to) };
    case "groundTurned":
    case "groundGrew":
      return { ...battle, board: withChanges(battle.board, event.changed) };
    case "leverPulled": {
      const { [hexKey(event.hex)]: _, ...others } = battle.obstacles;
      return { ...battle, board: withChanges(battle.board, event.changed), obstacles: others };
    }
    case "lootTaken":
      return afterLoot(battle, event);
    case "captiveFreed":
      return afterFreeing(battle, event);
    case "engineFired":
      return afterFiring(battle, event);
    case "orderGiven":
      return afterOrder(battle, event);
    case "waveCame":
      return afterWave(battle, event);
    case "reservesCame":
      return afterReserves(battle, event);
    case "boonTaken":
      return afterBoon(battle, event);
    case "barrierRaised": {
      const { side, until } = event;
      const raised = event.hexes.map((hex) => [hexKey(hex), { side, until }]);
      return { ...battle, barriers: { ...battle.barriers, ...Object.fromEntries(raised) } };
    }
    case "barriersFell": {
      const gone = new Set<string>(event.hexes.map(hexKey));
      const left = Object.entries(battle.barriers).filter(([key]) => !gone.has(key));
      return { ...battle, barriers: Object.fromEntries(left) };
    }
    case "roundStarted":
      return { ...battle, round: event.round };
    case "turnStarted": {
      const now = { ...battle, active: event.squad };
      return findSquad(battle, event.squad)?.defending
        ? changeSquad(now, event.squad, { defending: false })
        : now;
    }
    case "squadDefended":
      return changeSquad(battle, event.squad, { defending: true });
    case "sideRetreated":
      return changeSquad(battle, event.squad, { health: event.health });
    case "battleEnded":
      return { ...battle, winner: event.winner };
    case "obstacleRolled": {
      const { [hexKey(event.path[0] as Hex)]: _, ...others } = battle.obstacles;
      const goal = hexKey(event.path.at(-1) as Hex);
      return { ...battle, obstacles: event.lost ? others : { ...others, [goal]: event.obstacle } };
    }
    case "obstacleBurst":
    case "obstacleBroken": {
      const { [hexKey(event.hex)]: _, ...others } = battle.obstacles;
      return { ...battle, obstacles: others };
    }
    case "fireSpread":
      return { ...battle, fires: withFire(battle.fires, event.hexes, event) };
    case "firesOut": {
      const gone = new Set<string>(event.hexes.map(hexKey));
      const left = Object.entries(battle.fires).filter(([key]) => !gone.has(key));
      return { ...battle, fires: Object.fromEntries(left) };
    }
    case "pointWon": {
      const { goal } = battle;
      if (!goal) return battle;
      return { ...battle, goal: { ...goal, points: { ...goal.points, [event.side]: event.points } } };
    }
    case "trapSet": {
      const { side, harm } = event;
      return { ...battle, traps: { ...battle.traps, [hexKey(event.hex)]: { side, harm } } };
    }
    case "trapSprung": {
      const { [hexKey(event.hex)]: _, ...traps } = battle.traps;
      return lose({ ...battle, traps }, event.squad, event);
    }
    case "areaStruck":
    case "windBlew":
    case "mistMoved":
    case "squadRouted":
    case "squadWaited":
      return battle;
  }
}

/** Each circle, and who has more squads in it. */
export const circlePlaces = (battle: BattleState): { hexes: Hex[]; holder: Side | null }[] =>
  circlesOf(battle).map(({ hexes, lead }) => ({
    hexes: [...hexes].flatMap((key) => battle.board[key]?.hex ?? []),
    holder: leaderOf(lead),
  }));

/** Everything that brings points, the middle first. */
export function goalHexes({ goal, board }: BattleState): Hex[] {
  const hexes = (goal?.hexes ?? []).flatMap((key) => board[key]?.hex ?? []);
  const farthest = (hex: Hex) => Math.max(...hexes.map((other) => distance(hex, other)));
  return hexes.sort((a, b) => farthest(a) - farthest(b));
}

/** So many of them at most, from all over the list. */
export const spread = (hexes: readonly Hex[], most: number): readonly Hex[] =>
  hexes.length <= most
    ? hexes
    : Array.from({ length: most }, (_, index) => hexes[Math.floor((index * hexes.length) / most)] as Hex);

function lose(
  battle: BattleState,
  id: SquadId,
  { health, absorbed }: { readonly health: number; readonly absorbed: number },
): BattleState {
  return changeSquad(battle, id, { health, shield: (findSquad(battle, id)?.shield ?? 0) - absorbed });
}

export function labelsOf(battle: BattleState, events: readonly BattleEvent[]): Label[] {
  const label = (id: SquadId, text: string) => {
    const squad = findSquad(battle, id);
    return squad ? [{ hex: squad.hex, text }] : [];
  };
  return events.flatMap((event) => {
    if (event.type === "pointWon")
      return goalHexes(battle)
        .slice(0, 1)
        .map((hex) => ({ hex, text: "+1" }));
    if (event.type === "lootTaken")
      return [
        {
          ...{ hex: event.hex, loot: event.loot },
          text: `+${Object.values(event.loot).reduce((sum, one) => sum + one, 0)}`,
        },
      ];
    if (event.type === "squadHit") return label(event.target, `−${event.damage}`);
    if (
      event.type === "squadFell" ||
      event.type === "squadHarmed" ||
      event.type === "squadCrashed" ||
      event.type === "trapSprung" ||
      event.type === "poisonHurt" ||
      event.type === "sideRetreated"
    ) {
      return label(event.squad, `−${event.damage}`);
    }
    return event.type === "squadHealed" ? label(event.target, `+${event.amount}`) : [];
  });
}

function withChanges(before: BattleState["board"], changed: Changed): BattleState["board"] {
  let board = before;
  for (const { hex, to } of changed) board = withTerrain(board, [hex], to);
  return board;
}
