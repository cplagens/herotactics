// Engines (GAME_DESIGN §6): whoever stands beside one can fire it instead of striking. It shoots straight away from them, like a kick,
// so where one stands is what one aims with, and the enemy can do the same from the other side.
import type { ObstacleDef } from "../../story/types.ts";
import type { BattleEvent } from "../commands.ts";
import { type Hex, hexKey } from "../hex.ts";
import { type BattleState, heightAt } from "./state.ts";

export type EngineDef = NonNullable<ObstacleDef["fires"]>;

/** Where the bolt flies if somebody on `from` fires the engine on `hex`: as far as it reaches, or until something is in the way. */
export function boltPath(battle: BattleState, from: Hex, hex: Hex, { reach }: EngineDef): Hex[] {
  const step = { q: hex.q - from.q, r: hex.r - from.r };
  const path: Hex[] = [];
  let at = hex;
  while (path.length < reach) {
    at = { q: at.q + step.q, r: at.r + step.r };
    const field = battle.board[hexKey(at)];
    if (!field || field.height > heightAt(battle, hex)) break;
    path.push(at);
    if (battle.obstacles[hexKey(at)] !== undefined) break;
  }
  return path;
}

/** With one bolt less. Also for the display, which knows only the event. */
export const afterFiring = (
  battle: BattleState,
  { hex, leaves }: Pick<Extract<BattleEvent, { type: "engineFired" }>, "hex" | "leaves">,
): BattleState => ({ ...battle, obstacles: { ...battle.obstacles, [hexKey(hex)]: leaves } });
