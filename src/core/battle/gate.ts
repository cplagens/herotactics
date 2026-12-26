// Gates (GAME_DESIGN §6): two hexes of the same ground that belong together. Whoever comes to rest on one of them, by
// themselves or not, comes out of the other, unless somebody or something is in the way there.
import type { BattleEvent } from "../commands.ts";
import { type Hex, hexKey, sameHex } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { type BattleState, changeSquad, findSquad, isStanding, type SquadId } from "./state.ts";
import { springTrap } from "./trap.ts";

/** Where somebody comes out who enters the gate on this hex. Null: there is no gate, or its other end is not free. */
export function farEnd(rules: Rules, battle: BattleState, hex: Hex): Hex | null {
  const terrain = battle.board[hexKey(hex)]?.terrain;
  if (terrain === undefined || !terrainDef(rules, terrain).leads) return null;
  const other = Object.values(battle.board).find(
    (field) => field.terrain === terrain && !sameHex(field.hex, hex),
  )?.hex;
  if (!other || battle.obstacles[hexKey(other)]) return null;
  return battle.squads.some((squad) => isStanding(squad) && sameHex(squad.hex, other)) ? null : other;
}

/** A squad has come to where it stands now: a trap catches it, or a gate takes it on, where a trap may wait again. */
export function arrive(
  rules: Rules,
  battle: BattleState,
  id: SquadId,
): { readonly battle: BattleState; readonly events: readonly BattleEvent[] } {
  const caught = springTrap(battle, id);
  const squad = findSquad(caught.battle, id);
  if (caught.events.length > 0 || !squad || !isStanding(squad)) return caught;
  const to = farEnd(rules, battle, squad.hex);
  if (!to) return caught;
  const passed: BattleEvent = { type: "squadPassed", squad: id, from: squad.hex, to };
  const there = springTrap(changeSquad(battle, id, { hex: to }), id);
  return { battle: there.battle, events: [passed, ...there.events] };
}
