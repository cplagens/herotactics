// The battle AI (ARCHITECTURE §6): rates every combination of move and action, then looks at the strongest reply to
// the best of them. The same battle with the same random numbers always gives the same command.
import { applyBattle, legalBattleCommands } from "../../core/battle/apply.ts";
import { type BattleState, findSquad, type Side } from "../../core/battle/state.ts";
import type { BattleCommand } from "../../core/commands.ts";
import { createRng, type Rng, type RngState } from "../../core/rng.ts";
import type { Rules } from "../../core/rules.ts";
import { createDistances, type Distances } from "./distances.ts";
import { rate } from "./rate.ts";
import type { Skill } from "./skill.ts";

/** A whole turn: `first` is the move, or the action if the squad stays. */
type Plan = { readonly first: BattleCommand; readonly battle: BattleState; readonly rating: number };

/** What the active squad should do next. After a move, ask again for its action. */
export function chooseBattleCommand(
  rules: Rules,
  battle: BattleState,
  { budget, mistakes }: Skill,
  random: RngState,
): BattleCommand {
  const distances = distancesOf(rules, battle.board);
  let rated = 0;

  const plansOf = (before: BattleState): Plan[] => {
    const side = activeSide(before);
    const plans: Plan[] = [];
    const add = (first: BattleCommand, from: BattleState, action: BattleCommand) => {
      const after = applied(rules, from, action);
      rated++;
      plans.push({ first, battle: after, rating: rate(rules, distances, after, side) });
    };
    for (const first of legalBattleCommands(rules, before)) {
      // Whether an army is worth saving is no question of this battle alone
      if (first.type === "retreat") continue;
      if (first.type !== "moveSquad") {
        add(first, before, first);
        continue;
      }
      const moved = applied(rules, before, first);
      for (const action of legalBattleCommands(rules, moved)) add(first, moved, action);
    }
    return plans;
  };

  /** After the next turn of the enemy, own squads in between included. */
  const afterReply = (start: BattleState, side: Side): number => {
    let now = start;
    while (!now.winner) {
      const enemy = activeSide(now) !== side;
      now = best(plansOf(now)).battle;
      if (enemy) break;
    }
    return rate(rules, distances, now, side);
  };

  const side = activeSide(battle);
  const plans = plansOf(battle).sort((a, b) => b.rating - a.rating);
  const rng = createRng(random);
  if (rng.int(100) < mistakes) return mistake(plans, rng).first;
  let choice = best(plans);
  let highest = Number.NEGATIVE_INFINITY;
  // Only plans with a reply are compared with each other: without one, every plan looks better than it is
  for (const plan of plans) {
    const rating = afterReply(plan.battle, side);
    if (rating > highest) {
      highest = rating;
      choice = plan;
    }
    if (rated >= budget) break;
  }
  return choice.first;
}

/** The board stays the same object until its terrain changes: what was worked out for one command serves the next. */
const known = new WeakMap<Rules, WeakMap<BattleState["board"], Distances>>();

function distancesOf(rules: Rules, board: BattleState["board"]): Distances {
  const boards = known.get(rules) ?? new WeakMap<BattleState["board"], Distances>();
  known.set(rules, boards);
  const distances = boards.get(board) ?? createDistances(rules, board);
  boards.set(board, distances);
  return distances;
}

/** One of the better half: a missed chance, as people miss them, and not nonsense. */
function mistake(plans: readonly Plan[], rng: Rng): Plan {
  return rng.pick(plans.slice(0, Math.ceil(plans.length / 2)));
}

/** The first of the best, so the order of the legal commands decides between equals. */
function best(plans: readonly Plan[]): Plan {
  const [first, ...others] = plans;
  if (!first) throw new Error("Nothing can be done in this battle");
  return others.reduce((top, plan) => (plan.rating > top.rating ? plan : top), first);
}

function activeSide(battle: BattleState): Side {
  const squad = findSquad(battle, battle.active);
  if (!squad) throw new Error(`Unknown squad "${battle.active}"`);
  return squad.side;
}

function applied(rules: Rules, battle: BattleState, command: BattleCommand): BattleState {
  const result = applyBattle(rules, battle, command);
  if (!result.ok) throw new Error(`A legal command was refused: ${result.reason} ${JSON.stringify(command)}`);
  return result.battle;
}
