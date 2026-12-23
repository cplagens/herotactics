// The forecast of a quick battle (GAME_DESIGN §6): the battle played to its end a few times, with other luck each time.
import { applyBattle } from "../../core/battle/apply.ts";
import { drawnFrom } from "../../core/battle/luck.ts";
import type { Side } from "../../core/battle/state.ts";
import { createRng, seedRng } from "../../core/rng.ts";
import type { Rules } from "../../core/rules.ts";
import type { PlayerView } from "../../core/visibility.ts";
import { chooseBattleCommand } from "./choose.ts";
import { givesUp } from "./giveUp.ts";

/** `left`: percent of the health the side had that is left to it. */
export type Trial = { readonly won: boolean; readonly left: number };

/**
 * Without looking at replies. Measured against the level that a quick battle is played at: in even battles, the share
 * of victories differs by 7 points, at a third of the time.
 */
const HASTY = { budget: 1, mistakes: 0 };
/** No battle gets there: a safeguard against running for ever. */
const MOST = 2000;

/** `nth`: another number, other luck. The view does not know the real one, so this is a guess and no oracle. */
export function tryOut(rules: Rules, view: PlayerView, side: Side, nth: number): Trial {
  if (!view.battle) throw new Error("There is no battle to try out");
  const seed = createRng(view.random).int(2 ** 32);
  const rng = createRng(seedRng(seed, `trial ${nth}`));
  let { battle } = view;
  const healthOf = () =>
    battle.squads.reduce((sum, squad) => sum + (squad.side === side ? squad.health : 0), 0);
  const before = healthOf();
  for (let count = 0; !battle.winner && count < MOST; count++) {
    const command = givesUp(rules, battle)
      ? ({ type: "retreat", squad: battle.active } as const)
      : chooseBattleCommand(rules, battle, HASTY, rng.state());
    const result = applyBattle(rules, battle, command, drawnFrom(rng));
    if (!result.ok) throw new Error(`A legal command was refused: ${result.reason}`);
    battle = result.battle;
  }
  return { won: battle.winner === side, left: Math.floor((healthOf() * 100) / Math.max(1, before)) };
}
