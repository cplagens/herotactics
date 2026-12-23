// What happens to the health of a squad outside of the attack formula: losing it, shields, poison (GAME_DESIGN §6).
import type { BattleEvent } from "../commands.ts";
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
