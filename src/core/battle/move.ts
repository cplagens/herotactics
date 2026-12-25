// Where a squad can go (GAME_DESIGN §6).
import { groundCost } from "../ground.ts";
import {
  type Hex,
  type HexKey,
  hexKey,
  neighbours,
  type Path,
  pathTo,
  type Reached,
  reachable,
  type StepCost,
  sameHex,
} from "../hex.ts";
import { type Rules, unitDef } from "../rules.ts";
import { type BattleState, isBarred, isStanding, type Squad } from "./state.ts";
import { isTrapped } from "./trap.ts";

/** Hexes where the squad can end its move, without the one it stands on. */
export function moveTargets(rules: Rules, battle: BattleState, squad: Squad): Hex[] {
  const occupied = occupants(battle);
  return [...reachOf(rules, battle, squad)].filter(([key]) => !occupied.has(key)).map(([, { hex }]) => hex);
}

/** The path a move to `to` takes, or null if the squad cannot get there this turn. */
export function movePath(rules: Rules, battle: BattleState, squad: Squad, to: Hex): Path | null {
  if (occupants(battle).has(hexKey(to))) return null;
  return pathTo(reachOf(rules, battle, squad), to);
}

type Reach = ReadonlyMap<HexKey, Reached>;

// Whoever looks for something to do asks for all goals first, and then for the way to each. A state never changes
const known = new WeakMap<BattleState, WeakMap<Squad, { readonly rules: Rules; readonly reach: Reach }>>();

/** Everywhere the squad can get to this turn, places taken by others included. */
function reachOf(rules: Rules, battle: BattleState, squad: Squad): Reach {
  const squads = known.get(battle) ?? new WeakMap();
  known.set(battle, squads);
  const before = squads.get(squad);
  if (before?.rules === rules) return before.reach;
  const { speed } = unitDef(rules, squad.unit);
  const reach = reachable(squad.hex, speed, stepCost(rules, battle, squad, occupants(battle)));
  squads.set(squad, { rules, reach });
  return reach;
}

function occupants(battle: BattleState): Map<HexKey, Squad> {
  return new Map(battle.squads.filter(isStanding).map((squad) => [hexKey(squad.hex), squad]));
}

/** Own squads let each other through, enemies block and stop whoever comes next to them, or into a trap of theirs. */
function stepCost(rules: Rules, battle: BattleState, squad: Squad, occupied: Map<HexKey, Squad>): StepCost {
  const enemies = battle.squads.filter((other) => other.side !== squad.side && isStanding(other));
  const controlled = new Set(enemies.flatMap(({ hex }) => neighbours(hex).map(hexKey)));
  return (from, to) => {
    // The start is exempt: leaving a zone of control is free
    const held = controlled.has(hexKey(from)) || isTrapped(battle, squad.side, hexKey(from));
    if (!sameHex(from, squad.hex) && held) return null;
    const key = hexKey(to);
    const field = battle.board[key];
    if (!field || battle.obstacles[key] || isBarred(battle, squad.side, key)) return null;
    const other = occupied.get(key);
    if (other && other.side !== squad.side) return null;
    return groundCost(rules, squad.unit, battle.board[hexKey(from)], field);
  };
}
