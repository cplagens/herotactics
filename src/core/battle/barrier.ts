// Barriers keep one side out of single hexes for a while (GAME_DESIGN §6). Own squads pass and stand there as usual.
import type { AbilityDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { distance, type Hex, type HexKey, hexKey, neighbours, sameHex } from "../hex.ts";
import { type Barriers, type BattleState, isStanding, type Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** Replaces older barriers on the same hexes, those of the enemy too. */
export function barrier(
  battle: BattleState,
  squad: Squad,
  { spread, rounds }: Extract<AbilityDef, { use: "barrier" }>,
  target: Hex,
): Step | RuleError {
  if (sameHex(squad.hex, target)) return "noTarget";
  const until = battle.round + rounds;
  const taken = new Set(
    battle.squads
      .filter((other) => other.side !== squad.side && isStanding(other))
      .map(({ hex }) => hexKey(hex)),
  );
  // Otherwise the enemy would be locked in instead of out
  if (taken.has(hexKey(target))) return "occupied";
  const hexes = arc(squad.hex, target, spread).filter((hex) => {
    const key = hexKey(hex);
    const old = battle.barriers[key];
    return battle.board[key] && !taken.has(key) && !(old?.side === squad.side && old.until >= until);
  });
  if (hexes.length === 0) return "noEffect";
  const raised = hexes.map((hex): [HexKey, Barriers[HexKey]] => [hexKey(hex), { side: squad.side, until }]);
  return {
    battle: { ...battle, barriers: { ...battle.barriers, ...Object.fromEntries(raised) } },
    events: [{ type: "barrierRaised", squad: squad.id, side: squad.side, hexes, until }],
  };
}

/** The target and its neighbours to each side that are as far from the middle as itself. */
function arc(middle: Hex, target: Hex, spread: number): Hex[] {
  const away = distance(middle, target);
  const hexes = [{ q: target.q, r: target.r }];
  let ends = hexes;
  for (let step = 0; step < spread; step++) {
    const next = ends.flatMap((end) =>
      neighbours(end).filter(
        (hex) => distance(middle, hex) === away && !hexes.some((other) => sameHex(other, hex)),
      ),
    );
    hexes.push(...next);
    ends = next;
  }
  return hexes;
}

/** A round has begun: takes away those whose time is up. */
export function endBarriers(battle: BattleState): Step {
  const entries = Object.entries(battle.barriers) as [HexKey, Barriers[HexKey]][];
  const over = entries.filter(([, { until }]) => until < battle.round);
  if (over.length === 0) return { battle, events: [] };
  const left = entries.filter(([, { until }]) => until >= battle.round);
  const hexes = over.flatMap(([key]) => battle.board[key]?.hex ?? []);
  return {
    battle: { ...battle, barriers: Object.fromEntries(left) },
    events: [{ type: "barriersFell", hexes }],
  };
}
