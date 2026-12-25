// Levers (GAME_DESIGN §6): one kind of ground becomes another, everywhere on the board and for both sides.
// It breaks off with that: otherwise both sides would pull it to and fro.
import type { BattleEvent, RuleError } from "../commands.ts";
import { type Hex, type HexKey, hexKey } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { hurtByGround } from "./effects.ts";
import { type BattleState, isStanding, type Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

export function pullLever(
  rules: Rules,
  before: BattleState,
  squad: Squad,
  { obstacle, hex, lever: [one, other] }: { obstacle: string; hex: Hex; lever: readonly [string, string] },
): Step | RuleError {
  const board = { ...before.board };
  const changed: { hex: Hex; to: string }[] = [];
  for (const [key, field] of Object.entries(before.board) as [HexKey, BattleState["board"][HexKey]][]) {
    if (field.terrain !== one && field.terrain !== other) continue;
    const to = field.terrain === one ? other : one;
    board[key] = { ...field, terrain: to };
    changed.push({ hex: field.hex, to });
  }
  if (changed.length === 0) return "noEffect";
  const { [hexKey(hex)]: _, ...obstacles } = before.obstacles;
  let battle: BattleState = { ...before, board, obstacles };
  const events: BattleEvent[] = [{ type: "leverPulled", squad: squad.id, obstacle, hex, changed }];
  const places = new Map(changed.map((one) => [hexKey(one.hex), one.to]));
  for (const { id, hex: at } of before.squads.filter(isStanding)) {
    const to = places.get(hexKey(at));
    // Whoever has pulled it ends the turn there right after, and pays then
    if (to === undefined || id === squad.id || !terrainDef(rules, to).harm) continue;
    const hurt = hurtByGround(rules, battle, id);
    battle = hurt.battle;
    events.push(...hurt.events);
  }
  return { battle, events };
}
