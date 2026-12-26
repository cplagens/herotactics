// Before the first turn: where the own squads stand (GAME_DESIGN §6). No command, because nothing has begun yet: whoever
// opens the battle hands it on as the player has left it.
import { type Hex, hexKey, sameHex, toOffset } from "../hex.ts";
import { moveCostOf, type Rules, terrainDef } from "../rules.ts";
import { ZONE } from "../world/deploy.ts";
import { type BattleState, changeSquad, findSquad, isStanding, type Side, type SquadId } from "./state.ts";

/** Where squads of a side can stand: the columns at its own edge. The attacker comes from the left. */
export function zoneOf(rules: Rules, { board, obstacles }: BattleState, side: Side): Hex[] {
  const fields = Object.values(board);
  const columns = Math.max(...fields.map(({ hex }) => toOffset(hex).column)) + 1;
  const depth = Math.min(ZONE, Math.floor(columns / 2));
  return fields.flatMap(({ hex }) => {
    const { column } = toOffset(hex);
    const inside = side === "attacker" ? column < depth : column >= columns - depth;
    return inside && !obstacles[hexKey(hex)] && canStand(rules, board, null, hex) ? [hex] : [];
  });
}

/** `unit` null: anybody at all. */
function canStand(rules: Rules, board: BattleState["board"], unit: string | null, hex: Hex): boolean {
  const terrain = board[hexKey(hex)]?.terrain;
  if (terrain === undefined) return false;
  return (unit === null ? terrainDef(rules, terrain).moveCost : moveCostOf(rules, unit, terrain)) !== null;
}

/** Null if the squad cannot stand there. Two of one side change places. */
export function arrange(rules: Rules, battle: BattleState, id: SquadId, to: Hex): BattleState | null {
  const squad = findSquad(battle, id);
  if (!squad || sameHex(squad.hex, to)) return null;
  if (!zoneOf(rules, battle, squad.side).some((hex) => sameHex(hex, to))) return null;
  if (!canStand(rules, battle.board, squad.unit, to)) return null;
  const other = battle.squads.find((one) => isStanding(one) && sameHex(one.hex, to));
  const moved = changeSquad(battle, id, { hex: to });
  if (!other) return moved;
  if (other.side !== squad.side || !canStand(rules, battle.board, other.unit, squad.hex)) return null;
  return changeSquad(moved, other.id, { hex: squad.hex });
}
