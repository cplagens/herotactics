// The board gets dangerous from its edge (GAME_DESIGN §6), one ring with each round, so that no battle drags on: a safe
// middle would only move it there. Nobody is hurt at once: a ring changes when a round begins, and it hurts at the end of
// a turn, so everybody has time to leave.
import type { BattleEvent } from "../commands.ts";
import { type Hex, type HexKey, hexKey, toOffset } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import type { BattleState } from "./state.ts";

/** The hexes that change when `round` begins, none if it is too early or nothing is left. */
export function ringAt(rules: Rules, { closing, board }: BattleState, round: number): readonly Hex[] {
  if (!closing || round < closing.from) return [];
  const layer = round - closing.from;
  const places = Object.values(board).map((field) => ({ field, ...toOffset(field.hex) }));
  const columns = Math.max(...places.map(({ column }) => column)) + 1;
  const rows = Math.max(...places.map(({ row }) => row)) + 1;
  return places.flatMap(({ field: { hex, terrain }, column, row }) => {
    const depth = Math.min(column, row, columns - 1 - column, rows - 1 - row);
    // What nobody can enter anyway stays closed
    const open = terrain !== closing.to && terrainDef(rules, terrain).moveCost !== null;
    return depth === layer && open ? [hex] : [];
  });
}

/** A round has begun. */
export function closeRing(
  rules: Rules,
  battle: BattleState,
): { readonly battle: BattleState; readonly events: readonly BattleEvent[] } {
  const hexes = ringAt(rules, battle, battle.round);
  if (!battle.closing || hexes.length === 0) return { battle, events: [] };
  const { to } = battle.closing;
  return {
    battle: { ...battle, board: withTerrain(battle.board, hexes, to) },
    events: [{ type: "ringClosed", hexes, to }],
  };
}

export function withTerrain(
  before: BattleState["board"],
  hexes: readonly Hex[],
  terrain: string,
): BattleState["board"] {
  const board: Record<HexKey, BattleState["board"][HexKey]> = { ...before };
  for (const hex of hexes) {
    const field = before[hexKey(hex)];
    if (field) board[hexKey(hex)] = { ...field, terrain };
  }
  return board;
}
