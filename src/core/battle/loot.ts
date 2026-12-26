// Chests (GAME_DESIGN §6): whoever stands beside one can open it instead of striking. What was in it counts for the side,
// and what becomes of it after the battle is up to whoever has started that.
import type { Amounts } from "../../story/types.ts";
import type { BattleEvent } from "../commands.ts";
import { type Hex, hexKey } from "../hex.ts";
import { sumOf } from "../world/economy.ts";
import type { BattleState, Squad } from "./state.ts";

export function openChest(
  before: BattleState,
  squad: Squad,
  { obstacle, hex, loot }: { obstacle: string; hex: Hex; loot: Amounts },
): { readonly battle: BattleState; readonly events: readonly BattleEvent[] } {
  const event: BattleEvent = { type: "lootTaken", squad: squad.id, side: squad.side, obstacle, hex, loot };
  return { battle: afterLoot(before, event), events: [event] };
}

/** Also for the display, which knows only the event. */
export function afterLoot(
  battle: BattleState,
  { side, hex, loot }: Extract<BattleEvent, { type: "lootTaken" }>,
): BattleState {
  const { [hexKey(hex)]: _, ...obstacles } = battle.obstacles;
  const { spoils } = battle;
  return { ...battle, obstacles, spoils: { ...spoils, [side]: sumOf(spoils[side], loot) } };
}
