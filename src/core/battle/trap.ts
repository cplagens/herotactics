// Traps that somebody sets (GAME_DESIGN §6): everybody sees them, and only the other side is caught. Whoever comes onto
// one stays there, so it bars a way as well as it hurts.
import type { AbilityDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { type Hex, type HexKey, hexKey, sameHex } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { hurt, routed } from "./effects.ts";
import { type BattleState, findSquad, isStanding, type Side, type Squad, type SquadId } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** Only where somebody could step, and not below somebody who stands there already. */
export function setTrap(
  rules: Rules,
  battle: BattleState,
  { id, side }: Squad,
  { harm }: Extract<AbilityDef, { use: "trap" }>,
  target: Hex,
): Step | RuleError {
  const key = hexKey(target);
  const field = battle.board[key];
  if (!field) return "noTarget";
  if (battle.squads.some((other) => isStanding(other) && sameHex(other.hex, target))) return "occupied";
  if (battle.obstacles[key] || battle.traps[key] || terrainDef(rules, field.terrain).moveCost === null)
    return "noEffect";
  return {
    battle: { ...battle, traps: { ...battle.traps, [key]: { side, harm } } },
    events: [{ type: "trapSet", squad: id, side, hex: field.hex, harm }],
  };
}

/** Whether `side` would be caught here. */
export const isTrapped = ({ traps }: Pick<BattleState, "traps">, side: Side, key: HexKey): boolean =>
  traps[key] !== undefined && traps[key].side !== side;

/** A squad has come to where it stands now, by itself or not. Hurts past the armour, not past the shield. */
export function springTrap(battle: BattleState, id: SquadId): Step {
  const squad = findSquad(battle, id);
  if (!squad || !isStanding(squad)) return { battle, events: [] };
  const key = hexKey(squad.hex);
  const { [key]: trap, ...traps } = battle.traps;
  if (!trap || trap.side === squad.side) return { battle, events: [] };
  const hit = hurt({ ...battle, traps }, id, trap.harm);
  return {
    battle: hit.battle,
    events: [{ type: "trapSprung", squad: id, hex: squad.hex, ...hit.loss }, ...routed(hit.loss.health, id)],
  };
}
