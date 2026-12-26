// Looks back on a battle: which turns decided it, and what else would have been possible (GAME_DESIGN §7).
import { applyBattle } from "../../core/battle/apply.ts";
import { type BattleState, findSquad, type Side } from "../../core/battle/state.ts";
import type { BattleCommand } from "../../core/commands.ts";
import type { Rules } from "../../core/rules.ts";
import { chooseBattleCommand } from "./choose.ts";
import { distancesOf } from "./distances.ts";
import { rate } from "./rate.ts";

/** One turn of a squad, from its begin to the begin of the next one. */
export type PastTurn = { readonly before: BattleState; readonly after: BattleState };

export type TurningPoint = {
  /** Position in the list of turns. */
  readonly turn: number;
  /** How much better the battle looked for the side afterwards, negative: worse. 10 = one point of health. */
  readonly swing: number;
  /** What would have been clearly better, only for turns of the side itself. */
  readonly instead: readonly BattleCommand[] | null;
};

const MOST = 3;
/** Below that a turn is no turning point: about 6 points of health. */
const NOTABLE = 60;
/** The same for another way of playing it. Less, because luck and the counterattack are already taken off. */
const BETTER = 30;
/** Every turn of a whole battle is thought through again, so not as long as during the battle. No mistakes. */
const REVIEW = { budget: 800, mistakes: 0 };
/** Without mistakes nothing is drawn from it. */
const UNUSED = [1, 2, 3, 4] as const;

export function reportOn(rules: Rules, turns: readonly PastTurn[], side: Side): TurningPoint[] {
  const points = turns.flatMap(({ before, after }, turn) => {
    // That the last blow decided the battle is no news
    if (after.winner) return [];
    const now = rating(rules, after, side);
    const swing = now - rating(rules, before, side);
    const best = findSquad(before, before.active)?.side === side ? bestTurn(rules, before) : null;
    const missed = best ? rating(rules, best.after, side) - now : 0;
    const instead = best && missed >= BETTER ? best.commands : null;
    return [{ turn, swing, instead, missed: instead ? missed : 0 }];
  });
  // The greatest missed chance always has a place: it is the only one the player can learn from
  const [lesson] = points.filter(({ instead }) => instead).sort((a, b) => b.missed - a.missed);
  const others = points
    .filter((point) => point !== lesson && Math.abs(point.swing) >= NOTABLE)
    .sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing));
  return [...(lesson ? [lesson] : []), ...others]
    .slice(0, MOST)
    .sort((a, b) => a.turn - b.turn)
    .map(({ turn, swing, instead }) => ({ turn, swing, instead }));
}

const rating = (rules: Rules, battle: BattleState, side: Side) =>
  rate(rules, distancesOf(rules, battle.board), battle, side);

function bestTurn(rules: Rules, before: BattleState) {
  const commands: BattleCommand[] = [];
  let after = before;
  do {
    const command = chooseBattleCommand(rules, after, REVIEW, UNUSED);
    const result = applyBattle(rules, after, command);
    if (!result.ok) throw new Error(`A legal command was refused: ${result.reason}`);
    commands.push(command);
    after = result.battle;
  } while (["moveSquad", "giveOrder", "takeBoon"].includes(commands.at(-1)?.type ?? ""));
  return { commands, after };
}
