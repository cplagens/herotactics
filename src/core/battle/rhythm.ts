// Ground that changes by itself, again and again (GAME_DESIGN §6): like a lever that nobody has to pull. Everybody can count along,
// so a place that is harmless now is a place to be shoved to later.
import type { BattleEvent } from "../commands.ts";
import { type Hex, type HexKey, hexKey } from "../hex.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { hurtByGround } from "./effects.ts";
import { type BattleState, isStanding } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };
export type Changed = readonly { readonly hex: Hex; readonly to: string }[];

/** One kind of ground becomes the other everywhere on the board, and the other way round. */
export function swapped(
  before: BattleState["board"],
  [one, other]: readonly [string, string],
): { readonly board: BattleState["board"]; readonly changed: Changed } {
  const board = { ...before };
  const changed: { hex: Hex; to: string }[] = [];
  for (const [key, field] of Object.entries(before) as [HexKey, BattleState["board"][HexKey]][]) {
    if (field.terrain !== one && field.terrain !== other) continue;
    const to = field.terrain === one ? other : one;
    board[key] = { ...field, terrain: to };
    changed.push({ hex: field.hex, to });
  }
  return { board, changed };
}

/** Whoever stands where it has become dangerous pays at once. `spared`: whose turn ends there anyway. */
export function hurtByChange(
  rules: Rules,
  before: BattleState,
  changed: Changed,
  spared: string | null = null,
): Step {
  let battle = before;
  const events: BattleEvent[] = [];
  const places = new Map(changed.map(({ hex, to }) => [hexKey(hex), to]));
  for (const { id, hex } of before.squads.filter(isStanding)) {
    const to = places.get(hexKey(hex));
    if (to === undefined || id === spared || !terrainDef(rules, to).harm) continue;
    const hurt = hurtByGround(rules, battle, id);
    battle = hurt.battle;
    events.push(...hurt.events);
  }
  return { battle, events };
}

const turnsAfter = ({ rhythm }: Pick<BattleState, "rhythm">, round: number): boolean =>
  rhythm !== null && round >= 1 && round % rhythm.every === 0;

/** The hexes that hurt as soon as `round` ends, with how much. None if nothing changes then. */
export function turningAt(
  rules: Rules,
  battle: Pick<BattleState, "rhythm" | "board">,
  round: number,
): readonly { readonly hex: Hex; readonly harm: number }[] {
  if (!battle.rhythm || !turnsAfter(battle, round)) return [];
  return swapped(battle.board, battle.rhythm.swap).changed.flatMap(({ hex, to }) => {
    const { harm } = terrainDef(rules, to);
    return harm ? [{ hex, harm }] : [];
  });
}

/** Rounds until it changes again, this one included. Null: never. */
export const turnsIn = ({ rhythm, round }: Pick<BattleState, "rhythm" | "round">): number | null =>
  rhythm && rhythm.every - ((round - 1) % rhythm.every);

/** A round has begun: whether the last one was the one after which the ground changes. */
export function turnGround(rules: Rules, before: BattleState): Step {
  if (!before.rhythm || !turnsAfter(before, before.round - 1)) return { battle: before, events: [] };
  const { board, changed } = swapped(before.board, before.rhythm.swap);
  if (changed.length === 0) return { battle: before, events: [] };
  const { battle, events } = hurtByChange(rules, { ...before, board }, changed);
  return { battle, events: [{ type: "groundTurned", changed }, ...events] };
}
