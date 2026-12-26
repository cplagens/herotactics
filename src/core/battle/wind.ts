// Gusts (GAME_DESIGN §6): after every so many rounds the wind moves everybody a little, and all know beforehand which way. Whoever
// defends holds their ground, and so does whoever stands behind something.
import type { BattleEvent } from "../commands.ts";
import { CLIFF } from "../ground.ts";
import { DIRECTIONS, type Hex, hexKey } from "../hex.ts";
import { obstacleDef, type Rules, terrainDef, unitDef } from "../rules.ts";
import { moveAlong, SLIDE } from "./shove.ts";
import { type BattleState, findSquad, isStanding, type Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** Where the wind blows to when `round` ends, as a place in DIRECTIONS. Null: it is calm. */
export function gustAt({ wind }: Pick<BattleState, "wind">, round: number): number | null {
  if (!wind || round < 1 || round % wind.every !== 0) return null;
  return wind.blows[(round / wind.every - 1) % wind.blows.length] ?? null;
}

const stepFrom = ({ q, r }: Hex, to: number, steps: number): Hex => {
  const way = DIRECTIONS[to] as Hex;
  return { q: q + way.q * steps, r: r + way.r * steps };
};

/** Whether something stands right where the wind comes from. */
export const isSheltered = ({ obstacles }: Pick<BattleState, "obstacles">, hex: Hex, to: number): boolean =>
  obstacles[hexKey(stepFrom(hex, to, -1))] !== undefined;

/** Whether the squad stays where it is, wherever that may be. */
export const holdsOut = (rules: Rules, { unit, defending }: Squad): boolean =>
  defending || unitDef(rules, unit).steady === true;

/**
 * Health that the next gust costs whoever stands here and does not hold out. Infinite over an edge. Others in the way are left
 * out: they may be gone by then.
 */
export function gustHarm(rules: Rules, battle: BattleState, hex: Hex, to: number): number {
  const { wind, board, obstacles } = battle;
  const field = board[hexKey(hex)];
  if (!wind || !field || isSheltered(battle, hex, to)) return 0;
  let at = field;
  let crash = 0;
  for (let step = 1; step <= wind.force || terrainDef(rules, at.terrain).slippery; step++) {
    const key = hexKey(stepFrom(hex, to, step));
    const next = board[key];
    if (!next) break;
    const obstacle = obstacles[key];
    if (obstacle !== undefined) {
      crash = obstacleDef(rules, obstacle).crash ?? 0;
      break;
    }
    const { moveCost, chasm } = terrainDef(rules, next.terrain);
    if (chasm) return Number.POSITIVE_INFINITY;
    if (moveCost === null || next.height - at.height >= CLIFF) break;
    at = next;
  }
  return crash + (at === field ? 0 : (terrainDef(rules, at.terrain).harm ?? 0));
}

/** The hexes that are dangerous when `round` ends. */
export function gustPerils(rules: Rules, battle: BattleState, round: number): readonly Hex[] {
  const to = gustAt(battle, round);
  if (to === null) return [];
  return Object.values(battle.board).flatMap(({ hex, terrain }) =>
    !battle.obstacles[hexKey(hex)] &&
    terrainDef(rules, terrain).moveCost !== null &&
    gustHarm(rules, battle, hex, to) > 0
      ? [hex]
      : [],
  );
}

/** A round has begun: the gust that was announced for the last one. */
export function blow(rules: Rules, before: BattleState): Step {
  const to = gustAt(before, before.round - 1);
  if (to === null || !before.wind) return { battle: before, events: [] };
  const { force } = before.wind;
  const { q, r } = DIRECTIONS[to] as Hex;
  // Whoever is furthest ahead first, so that nobody is in the way of those behind only because they come later
  const ahead = ({ hex }: Squad) => 2 * (hex.q * q + hex.r * r) + hex.q * r + hex.r * q;
  const order = before.squads.filter(isStanding).sort((a, b) => ahead(b) - ahead(a));
  let battle = before;
  const events: BattleEvent[] = [{ type: "windBlew", to }];
  for (const { id } of order) {
    const squad = findSquad(battle, id);
    if (!squad || !isStanding(squad) || holdsOut(rules, squad) || isSheltered(before, squad.hex, to))
      continue;
    const way = Array.from({ length: force + SLIDE }, (_, index) => stepFrom(squad.hex, to, index + 1));
    const moved = moveAlong(rules, battle, squad, way, force);
    if (!moved) continue;
    battle = moved.battle;
    if (moved.path.length > 1) events.push({ type: "squadCarried", squad: id, path: moved.path });
    events.push(...moved.events);
  }
  return { battle, events };
}
