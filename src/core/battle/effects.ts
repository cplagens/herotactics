// What happens to the health of a squad outside of the attack formula: losing it, shields, poison (GAME_DESIGN §6).
import type { BattleEvent } from "../commands.ts";
import { type Hex, hexKey } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { type BattleState, changeSquad, findSquad, type SquadId } from "./state.ts";

export type Loss = { readonly damage: number; readonly absorbed: number; readonly health: number };

/** Takes health from a squad, its shield first. The caller reports the loss. */
export function hurt(battle: BattleState, id: SquadId, amount: number): { battle: BattleState; loss: Loss } {
  const squad = findSquad(battle, id);
  if (!squad) throw new Error(`Unknown squad "${id}"`);
  const absorbed = Math.min(squad.shield, amount);
  const damage = amount - absorbed;
  const health = Math.max(0, squad.health - damage);
  return {
    battle: changeSquad(battle, id, { health, shield: squad.shield - absorbed }),
    loss: { damage, absorbed, health },
  };
}

export function routed(health: number, squad: SquadId): BattleEvent[] {
  return health === 0 ? [{ type: "squadRouted", squad }] : [];
}

/** Whether something in motion does not come to rest here by itself. */
export function isSlippery(rules: Rules, { board }: BattleState, hex: Hex): boolean {
  const field = board[hexKey(hex)];
  return field !== undefined && terrainDef(rules, field.terrain).slippery === true;
}

/** Health that it costs to come to rest on this hex. */
export function harmAt(rules: Rules, battle: BattleState, hex: Hex): number {
  const field = battle.board[hexKey(hex)];
  const ground = field ? (terrainDef(rules, field.terrain).harm ?? 0) : 0;
  return Math.max(ground, battle.fires[hexKey(hex)]?.harm ?? 0);
}

/** What the ground does to a squad that comes to rest on it. */
export function hurtByGround(
  rules: Rules,
  battle: BattleState,
  id: SquadId,
): { battle: BattleState; events: BattleEvent[] } {
  const squad = findSquad(battle, id);
  const field = squad && squad.health > 0 ? battle.board[hexKey(squad.hex)] : undefined;
  const harm = squad ? harmAt(rules, battle, squad.hex) : 0;
  if (!field || harm === 0) return { battle, events: [] };
  const hit = hurt(battle, id, harm);
  const terrain = battle.fires[hexKey(field.hex)]?.harm === harm ? null : field.terrain;
  return {
    battle: hit.battle,
    events: [{ type: "squadHarmed", squad: id, terrain, ...hit.loss }, ...routed(hit.loss.health, id)],
  };
}

/**
 * A turn of the squad begins: abilities reload, then poison works, past armour and shield. It can rout the squad.
 * After waiting it is still the same turn, so nothing of that happens again.
 */
export function startTurn(battle: BattleState, id: SquadId): { battle: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [{ type: "turnStarted", squad: id }];
  const squad = findSquad(battle, id);
  if (squad?.waited) return { battle: { ...battle, active: id }, events };
  const reload = squad?.reload.map((turns) => Math.max(0, turns - 1)) ?? [];
  const after: BattleState = { ...changeSquad(battle, id, { reload, defending: false }), active: id };
  if (!squad?.poison) return { battle: after, events };

  const { damage, turns } = squad.poison;
  const health = Math.max(0, squad.health - damage);
  const poison = turns > 1 ? { damage, turns: turns - 1 } : null;
  events.push({ type: "poisonHurt", squad: id, damage, health }, ...routed(health, id));
  return { battle: changeSquad(after, id, { health, poison }), events };
}
