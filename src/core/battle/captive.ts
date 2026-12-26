// Captives (GAME_DESIGN §6): whoever stands beside one can free it instead of striking, and it fights for their side from then on.
// Which unit it is depends on the faction, so both sides want it equally.
import type { ObstacleDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { type Hex, hexKey } from "../hex.ts";
import { moveCostOf, type Rules, unitDef } from "../rules.ts";
import { type BattleState, type Side, type Squad, squadOf } from "./state.ts";

type CaptiveDef = NonNullable<ObstacleDef["captive"]>;

/** Who would come out for this side. Null: nobody of its faction is held there. */
export const captiveFor = (
  { sides }: Pick<BattleState, "sides">,
  side: Side,
  { units }: CaptiveDef,
): string | null => units[sides[side]] ?? null;

export function freeCaptive(
  rules: Rules,
  before: BattleState,
  { id: squad, side }: Squad,
  { obstacle, hex, captive }: { obstacle: string; hex: Hex; captive: CaptiveDef },
): { readonly battle: BattleState; readonly events: readonly BattleEvent[] } | RuleError {
  const unit = captiveFor(before, side, captive);
  const terrain = before.board[hexKey(hex)]?.terrain;
  if (unit === null || terrain === undefined || moveCostOf(rules, unit, terrain) === null) return "noEffect";
  const health = Math.max(1, Math.floor((unitDef(rules, unit).health * captive.health) / 100));
  // Only one can ever have stood on this hex, so its place makes a name that nobody else has
  const placed = squadOf(rules, side, { id: `freed ${hexKey(hex)}`, unit, hex, health });
  // Not before the next round, like everybody who has just come
  const event: BattleEvent = {
    ...{ type: "captiveFreed", squad, side, obstacle, hex },
    freed: { ...placed, acted: true },
  };
  return { battle: afterFreeing(before, event), events: [event] };
}

/** Also for the display, which knows only the event. */
export function afterFreeing(
  battle: BattleState,
  { hex, freed }: Extract<BattleEvent, { type: "captiveFreed" }>,
): BattleState {
  const { [hexKey(hex)]: _, ...obstacles } = battle.obstacles;
  return { ...battle, obstacles, squads: [...battle.squads, freed] };
}
