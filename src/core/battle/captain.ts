// Battles that are over as soon as one certain squad falls (GAME_DESIGN §6): each side has a captain to guard and one to get at,
// however many others still stand.
import { type Rules, unitDef } from "../rules.ts";
import { type BattleState, type Captains, changeSquad, findSquad, type Side, type Squad } from "./state.ts";

/** The strongest of a side, the first one of equals. */
export function strongestOf(rules: Rules, squads: readonly Squad[], side: Side): Squad {
  const worth = ({ unit, health }: Squad) => unitDef(rules, unit).attack * health;
  return squads
    .filter((squad) => squad.side === side)
    .reduce((best, squad) => (worth(squad) > worth(best) ? squad : best));
}

export const isCaptain = ({ captains }: Pick<BattleState, "captains">, { id, side }: Squad): boolean =>
  captains?.ids[side] === id;

/** Only before the first turn: somebody else of the same side becomes captain, and gets the shield that comes with it. */
export function appoint(battle: BattleState, id: string): BattleState | null {
  const { captains } = battle;
  const squad = findSquad(battle, id);
  const former = squad && findSquad(battle, captains?.ids[squad.side] ?? "");
  if (!captains || !former || former === squad) return null;
  const { shield, ids } = captains;
  const relieved = changeSquad(battle, former.id, { shield: Math.max(0, former.shield - shield) });
  const next: Captains = { shield, ids: { ...ids, [squad.side]: id } };
  return { ...changeSquad(relieved, id, { shield: squad.shield + shield }), captains: next };
}
