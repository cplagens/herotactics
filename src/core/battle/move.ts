// Where a squad can go (GAME_DESIGN §6).
import { groundCost } from "../ground.ts";
import {
  distance,
  findPath,
  type Hex,
  type HexKey,
  hexKey,
  type Path,
  reachable,
  type StepCost,
  sameHex,
} from "../hex.ts";
import { type Rules, unitDef } from "../rules.ts";
import { type BattleState, isStanding, type Squad } from "./state.ts";

/** Hexes where the squad can end its move, without the one it stands on. */
export function moveTargets(rules: Rules, battle: BattleState, squad: Squad): Hex[] {
  const occupied = occupants(battle);
  const { speed } = unitDef(rules, squad.unit);
  return [...reachable(squad.hex, speed, stepCost(rules, battle, squad, occupied))]
    .filter(([key]) => !occupied.has(key))
    .map(([, { hex }]) => hex);
}

/** The path a move to `to` takes, or null if the squad cannot get there this turn. */
export function movePath(rules: Rules, battle: BattleState, squad: Squad, to: Hex): Path | null {
  const occupied = occupants(battle);
  if (occupied.has(hexKey(to))) return null;
  return findPath(squad.hex, to, stepCost(rules, battle, squad, occupied), unitDef(rules, squad.unit).speed);
}

function occupants(battle: BattleState): Map<HexKey, Squad> {
  return new Map(battle.squads.filter(isStanding).map((squad) => [hexKey(squad.hex), squad]));
}

/** Own squads let each other through, enemies block and stop whoever comes next to them. */
function stepCost(rules: Rules, battle: BattleState, squad: Squad, occupied: Map<HexKey, Squad>): StepCost {
  const enemies = battle.squads.filter((other) => other.side !== squad.side && isStanding(other));
  const controlled = (hex: Hex) => enemies.some((enemy) => distance(enemy.hex, hex) === 1);
  return (from, to) => {
    // The start is exempt: leaving a zone of control is free
    if (!sameHex(from, squad.hex) && controlled(from)) return null;
    const key = hexKey(to);
    const field = battle.board[key];
    if (!field) return null;
    const other = occupied.get(key);
    if (other && other.side !== squad.side) return null;
    return groundCost(rules, squad.unit, battle.board[hexKey(from)], field);
  };
}
