// Ground that moves (GAME_DESIGN §6): whoever comes to rest in a current is taken along, at the end of their own turn or
// when somebody has shoved them into it.

import type { BattleEvent, RuleError } from "../commands.ts";
import { DIRECTIONS, type Hex, hexKey, sameHex } from "../hex.ts";
import { type Rules, terrainDef, unitDef } from "../rules.ts";
import { restOnGround } from "./effects.ts";
import type { Foreseen } from "./foresee.ts";
import { moveAlong, type Shove, SLIDE, shove } from "./shove.ts";
import { type BattleState, findSquad, isStanding, type Squad, type SquadId } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/**
 * Only once: whoever comes to rest in a current again stays there for now, or two of them could play with somebody forever.
 * Null: nothing moves the squad.
 */
export function carry(rules: Rules, battle: BattleState, id: SquadId): Step | null {
  const squad = findSquad(battle, id);
  const terrain = squad && isStanding(squad) ? battle.board[hexKey(squad.hex)]?.terrain : undefined;
  const flows = terrain === undefined ? undefined : terrainDef(rules, terrain).flows;
  if (!squad || !flows || unitDef(rules, squad.unit).steady) return null;
  const { q, r } = DIRECTIONS[flows.to] as Hex;
  const way = Array.from({ length: flows.distance + SLIDE }, (_, index) => ({
    q: squad.hex.q + q * (index + 1),
    r: squad.hex.r + r * (index + 1),
  }));
  const moved = moveAlong(rules, battle, squad, way, flows.distance);
  if (!moved) return null;
  const { path, events } = moved;
  const carried: BattleEvent[] = path.length > 1 ? [{ type: "squadCarried", squad: id, path }] : [];
  return { battle: moved.battle, events: [...carried, ...events] };
}

/** Shoved into a current, the target goes on from there. */
export function shoveOn(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  target: Squad,
  ability: Shove,
): Step | RuleError {
  const shoved = shove(rules, battle, squad, target, ability);
  if (typeof shoved === "string") return shoved;
  const there = findSquad(shoved.battle, target.id);
  const carried = there && !sameHex(there.hex, target.hex) ? carry(rules, shoved.battle, target.id) : null;
  return carried ? { battle: carried.battle, events: [...shoved.events, ...carried.events] } : shoved;
}

/** For a preview: what a current will do with the active squad if it ends its turn where it stands. */
export const driftOf = (rules: Rules, battle: BattleState): Foreseen[] =>
  (carry(rules, battle, battle.active)?.events ?? []).map((event) => ({ event, certain: true, span: null }));

/** A squad ends its turn where it stands. Whoever is taken along has no time to rest. */
export const endOnGround = (rules: Rules, battle: BattleState, id: SquadId): Step =>
  carry(rules, battle, id) ?? restOnGround(rules, battle, id);
