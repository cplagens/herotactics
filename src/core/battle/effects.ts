// What happens to the health of a squad outside of the attack formula: losing it, shields, poison (GAME_DESIGN §6).
import type { BattleEvent } from "../commands.ts";
import { type Hex, hexKey } from "../hex.ts";
import { type Rules, terrainDef, unitDef } from "../rules.ts";
import { type BattleState, changeSquad, findSquad, isStanding, type Squad, type SquadId } from "./state.ts";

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

/** Health that a squad gets back if it comes to rest on this hex. */
export function mendAt(rules: Rules, battle: BattleState, hex: Hex, { unit, health }: Squad): number {
  const field = battle.board[hexKey(hex)];
  if (!field || harmAt(rules, battle, hex) > 0) return 0;
  return Math.min(terrainDef(rules, field.terrain).mends?.amount ?? 0, unitDef(rules, unit).health - health);
}

/** What the ground does to a squad that ends its turn on it: only whoever has the time to rest is healed. */
export function restOnGround(
  rules: Rules,
  battle: BattleState,
  id: SquadId,
): { battle: BattleState; events: BattleEvent[] } {
  const squad = findSquad(battle, id);
  if (!squad || !isStanding(squad)) return { battle, events: [] };
  const amount = mendAt(rules, battle, squad.hex, squad);
  if (amount <= 0) return hurtByGround(rules, battle, id);
  const key = hexKey(squad.hex);
  const field = battle.board[key];
  const to = field && terrainDef(rules, field.terrain).mends?.to;
  if (!field || to === undefined) return { battle, events: [] };
  const { hex, terrain: from } = field;
  const health = squad.health + amount;
  const healed = changeSquad(battle, id, { health });
  return {
    battle: { ...healed, board: { ...battle.board, [key]: { ...field, terrain: to } } },
    events: [
      { type: "squadHealed", squad: id, target: id, amount, health },
      { type: "terrainChanged", squad: id, hex, from, to },
    ],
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
