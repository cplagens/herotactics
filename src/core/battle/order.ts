// Who acts when (GAME_DESIGN §6).
import { type Rules, unitDef } from "../rules.ts";
import type { BattleState, Squad } from "./state.ts";

/**
 * Standing squads in the order of a whole round. With equal initiative the sides alternate and the attacker
 * begins. Routed squads count for that, so nobody else changes places when a squad falls.
 */
export function turnOrder(rules: Rules, squads: readonly Squad[]): Squad[] {
  // How many of the same side and initiative came before
  const before = new Map<string, number>();
  const ranked = squads.map((squad) => {
    const { initiative } = unitDef(rules, squad.unit);
    const equals = `${squad.side} ${initiative}`;
    const rank = before.get(equals) ?? 0;
    before.set(equals, rank + 1);
    return { squad, initiative, rank, side: squad.side === "attacker" ? 0 : 1 };
  });
  return ranked
    .sort((a, b) => b.initiative - a.initiative || a.rank - b.rank || a.side - b.side)
    .map(({ squad }) => squad)
    .filter((squad) => squad.health > 0);
}

/**
 * What the order bar shows: the rest of this round, the active squad first, and the whole next one. Whoever has
 * waited comes after everyone who has not, in the usual order.
 */
export function turnQueue(rules: Rules, battle: BattleState): { current: Squad[]; next: Squad[] } {
  if (battle.winner) return { current: [], next: [] };
  const next = turnOrder(rules, battle.squads);
  const left = next.filter((squad) => !squad.acted);
  return { current: [...left.filter(({ waited }) => !waited), ...left.filter(({ waited }) => waited)], next };
}
