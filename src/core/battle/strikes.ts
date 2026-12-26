// Stones that fall from the sky (GAME_DESIGN §6). Where they come down is known a whole round before, and the same for both
// sides: time to get away, or to see to it that somebody else cannot.
import type { StrikesDef } from "../../story/types.ts";
import type { BattleEvent } from "../commands.ts";
import { type Hex, type HexKey, hexKey } from "../hex.ts";
import type { Rng } from "../rng.ts";
import { type Rules, terrainDef } from "../rules.ts";
import { withTerrain } from "./closing.ts";
import { hurt, routed } from "./effects.ts";
import { type BattleState, isStanding, type Strikes } from "./state.ts";

type Struck = Pick<BattleState, "strikes" | "board" | "obstacles">;

/** The hexes on which stones fall when `round` ends. Whatever stands on one keeps it safe. */
export function strikesAt({ strikes, board, obstacles }: Struck, round: number): readonly Hex[] {
  return (strikes?.plan[round - 1] ?? []).flatMap((key) =>
    obstacles[key] === undefined ? (board[key]?.hex ?? []) : [],
  );
}

/** Nobody knows more than one round ahead. */
export const strikesSeen = (strikes: Strikes, round: number): Strikes => ({
  ...strikes,
  plan: strikes.plan.slice(0, round),
});

/** A round has begun: what was announced for the last one comes down. */
export function fallStones(
  rules: Rules,
  before: BattleState,
): { readonly battle: BattleState; readonly events: readonly BattleEvent[] } {
  const { strikes } = before;
  const hexes = strikesAt(before, before.round - 1);
  if (!strikes || hexes.length === 0) return { battle: before, events: [] };
  // Lava stays lava, and a chasm a chasm: otherwise a stone would make a safe place of them
  const changed = hexes.filter((hex) => {
    const def = terrainDef(rules, before.board[hexKey(hex)]?.terrain ?? "");
    return def.moveCost !== null && !def.harm;
  });
  const events: BattleEvent[] = [{ type: "stonesFell", hexes, changed, to: strikes.to }];
  let battle: BattleState = { ...before, board: withTerrain(before.board, changed, strikes.to) };
  const struck = new Set(hexes.map(hexKey));
  for (const { id, hex } of before.squads.filter(isStanding)) {
    if (!struck.has(hexKey(hex))) continue;
    const hit = hurt(battle, id, strikes.harm);
    battle = hit.battle;
    events.push(
      { type: "squadHarmed", squad: id, terrain: strikes.to, ...hit.loss },
      ...routed(hit.loss.health, id),
    );
  }
  return { battle, events };
}

/**
 * For each round the hexes, drawn before the battle. In pairs like everything on such a board. `free`: where a stone can come
 * down. `across`: the same place seen from the other edge. `around`: neighbours.
 */
export function drawStrikes(
  { from, until, count, size, harm, to }: StrikesDef,
  free: ReadonlySet<HexKey>,
  across: (key: HexKey) => HexKey,
  around: (key: HexKey) => readonly HexKey[],
  rng: Rng,
): Strikes {
  const between = ([least, most]: readonly [number, number]) => least + rng.int(most - least + 1);
  const plan = Array.from({ length: until }, (_, index): readonly HexKey[] => {
    if (index + 1 < from) return [];
    const round = new Set<HexKey>();
    for (let pairs = between(count); pairs > 0; pairs--) {
      const wanted = between(size);
      const patch = [rng.pick([...free])];
      while (patch.length < wanted) {
        const next = patch.flatMap(around).filter((key) => free.has(key) && !patch.includes(key));
        if (next.length === 0) break;
        patch.push(rng.pick(next));
      }
      for (const key of patch) round.add(key).add(across(key));
    }
    return [...round];
  });
  return { harm, to, plan };
}
