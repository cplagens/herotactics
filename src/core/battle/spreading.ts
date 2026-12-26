// Ground that spreads (GAME_DESIGN §6): after every so many rounds it grows onto all ground of one kind beside it. Nothing is
// drawn, so everybody can see where it will be next. Fire holds it back, and burns it down (fire.ts).
import type { BattleEvent } from "../commands.ts";
import { type Hex, hexKey, neighbours } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { type Changed, hurtByChange } from "./rhythm.ts";
import type { BattleState } from "./state.ts";

type Growth = { readonly hex: Hex; readonly to: string; readonly every: number };
type Grounds = Pick<BattleState, "board" | "fires" | "obstacles">;

/** The AI asks for each position it looks at, and most of them have the same board. */
const known = new WeakMap<BattleState["board"], readonly Growth[]>();

/** Everything beside it that it could grow onto, whenever that is. */
function reachable(rules: Rules, board: BattleState["board"]): readonly Growth[] {
  const found = known.get(board);
  if (found) return found;
  const growths = new Map<string, Growth>();
  for (const { hex, terrain } of Object.values(board)) {
    const { spreads } = terrainDef(rules, terrain);
    if (!spreads) continue;
    for (const next of neighbours(hex)) {
      const field = board[hexKey(next)];
      if (field?.terrain !== spreads.onto) continue;
      growths.set(hexKey(next), { hex: field.hex, to: terrain, every: spreads.every });
    }
  }
  const all = [...growths.values()];
  known.set(board, all);
  return all;
}

const isOpen = ({ fires, obstacles }: Grounds, hex: Hex): boolean =>
  fires[hexKey(hex)] === undefined && obstacles[hexKey(hex)] === undefined;

/** What changes as soon as `round` ends. */
function growthAfter(rules: Rules, battle: Grounds, round: number): Changed {
  if (round < 1) return [];
  return reachable(rules, battle.board)
    .filter(({ hex, every }) => round % every === 0 && isOpen(battle, hex))
    .map(({ hex, to }) => ({ hex, to }));
}

/** The hexes that hurt as soon as `round` ends because something has grown there, with how much. */
export const growingAt = (
  rules: Rules,
  battle: Grounds,
  round: number,
): readonly { readonly hex: Hex; readonly harm: number }[] =>
  growthAfter(rules, battle, round).flatMap(({ hex, to }) => {
    const { harm } = terrainDef(rules, to);
    return harm ? [{ hex, harm }] : [];
  });

/** What grows here next, and with which round it is there. Null: nothing beside it spreads. */
export function growsHere(
  rules: Rules,
  battle: Grounds & Pick<BattleState, "round">,
  hex: Hex,
): { readonly to: string; readonly round: number } | null {
  const key = hexKey(hex);
  const growth = reachable(rules, battle.board).find((one) => hexKey(one.hex) === key);
  if (!growth || !isOpen(battle, hex)) return null;
  const { to, every } = growth;
  return { to, round: battle.round + every - ((battle.round - 1) % every) };
}

/** A round has begun: whether the last one was one after which something grows. */
export function growGround(
  rules: Rules,
  before: BattleState,
): { readonly battle: BattleState; readonly events: readonly BattleEvent[] } {
  const changed = growthAfter(rules, before, before.round - 1);
  if (changed.length === 0) return { battle: before, events: [] };
  const board = { ...before.board };
  for (const { hex, to } of changed) {
    const field = board[hexKey(hex)];
    if (field) board[hexKey(hex)] = { ...field, terrain: to };
  }
  const { battle, events } = hurtByChange(rules, { ...before, board }, changed);
  return { battle, events: [{ type: "groundGrew", changed }, ...events] };
}
