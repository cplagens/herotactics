// The battle AI (ARCHITECTURE §6): rates every combination of move and action, then looks at the strongest reply to
// the best of them. The same battle with the same random numbers always gives the same command.
import { applyBattle, legalBattleCommands } from "../../core/battle/apply.ts";
import { type BattleState, findSquad, isStanding, type Side } from "../../core/battle/state.ts";
import type { BattleCommand } from "../../core/commands.ts";
import { hexKey } from "../../core/hex.ts";
import { createRng, type Rng, type RngState } from "../../core/rng.ts";
import { obstacleDef, type Rules } from "../../core/rules.ts";
import { boonNow } from "./boon.ts";
import { distancesOf } from "./distances.ts";
import { ordersNow } from "./order.ts";
import { rate } from "./rate.ts";
import type { Skill } from "./skill.ts";

/** A whole turn: `first` is the move, or the action if the squad stays. */
type Plan = {
  readonly first: BattleCommand;
  readonly battle: BattleState;
  readonly rating: number;
  /** For what is gone afterwards for both sides, and so is seen in no rating. */
  readonly price: number;
};

/** A lever works only once: four points of health are worth waiting for, a slightly better place is not. */
const LEVER = 40;
/** Until this round an attack has to pay off. Afterwards it is worth this much more in itself, from round to round. */
const PATIENT_ROUNDS = 6;
const IMPATIENCE = 12;
/**
 * How much worse than now a defeat may look at most, divided by the rounds since then. As much better looks a victory
 * that is supposed to come from waiting.
 */
const FEAR = 2000;

/** What the active squad should do next. After a move, ask again for its action. */
export function chooseBattleCommand(
  rules: Rules,
  now: BattleState,
  { budget, mistakes, ahead = 1 }: Skill,
  random: RngState,
): BattleCommand {
  const boon = boonNow(rules, now);
  if (boon) return boon;
  if (ordersNow(rules, now)) return { type: "giveOrder", squad: now.active };
  // Whoever is still to come does not count: to beat those who are here is always right, and to place a wave in every
  // branch of the search would take seconds
  const battle: BattleState = now.waves ? { ...now, waves: null } : now;
  const distances = distancesOf(rules, battle.board);
  let rated = 0;

  const plansOf = (before: BattleState): Plan[] => {
    const side = activeSide(before);
    const plans: Plan[] = [];
    const add = (first: BattleCommand, from: BattleState, action: BattleCommand) => {
      const after = applied(rules, from, action);
      rated++;
      const price = pullsLever(rules, from, action) ? LEVER : 0;
      plans.push({ first, battle: after, rating: rate(rules, distances, after, side) - price, price });
    };
    for (const first of legalBattleCommands(rules, before)) {
      // Questions of their own, see giveUp.ts and order.ts
      if (first.type === "retreat" || first.type === "giveOrder") continue;
      if (first.type !== "moveSquad") {
        add(first, before, first);
        continue;
      }
      const moved = applied(rules, before, first);
      // Routed by a trap on the way: there is no action to look for
      if (moved.winner || moved.active !== before.active) {
        rated++;
        plans.push({ first, battle: moved, rating: rate(rules, distances, moved, side), price: 0 });
        continue;
      }
      for (const action of legalBattleCommands(rules, moved))
        if (action.type !== "giveOrder") add(first, moved, action);
    }
    return plans;
  };

  /** After the next turns of the enemy, own squads in between included. Everyone plays what looks best at once. */
  const afterReply = (start: BattleState, side: Side): number => {
    let then = start;
    for (let left = ahead; left > 0 && !then.winner; ) {
      if (activeSide(then) !== side) left--;
      then = best(plansOf(then)).battle;
    }
    return rate(rules, distances, then, side);
  };

  const side = activeSide(battle);
  // The search expects the enemy to come and to attack, and then waiting is often better: the counterattack is free.
  // Whoever meets an enemy that only defends itself would wait forever
  const late = Math.max(0, battle.round - PATIENT_ROUNDS);
  const enough = toughness(battle, side);
  const { active } = battle;
  const far = distances.wayOf(battle, active);
  const current = rate(rules, distances, battle, side);
  const span = Math.floor(FEAR / Math.max(1, late));
  const urged = (rating: number, { battle: after }: Plan) => {
    if (late === 0) return rating;
    const hoped = Math.max(current - span, rating);
    if (toughness(after, side) < enough) return hoped + late * IMPATIENCE;
    const closer = Math.max(0, far - distances.wayOf(after, active));
    return Math.min(current + span, hoped) + Math.floor((late * IMPATIENCE * closer) / (far + 1));
  };
  const plans = plansOf(battle)
    .map((plan) => ({ ...plan, rating: urged(plan.rating, plan) }))
    .sort((a, b) => b.rating - a.rating);
  const rng = createRng(random);
  if (rng.int(100) < mistakes) return mistake(plans, rng).first;
  let choice = best(plans);
  let highest = Number.NEGATIVE_INFINITY;
  // Only plans with a reply are compared with each other: without one, every plan looks better than it is
  for (const plan of plans) {
    const rating = urged(afterReply(plan.battle, side) - plan.price, plan);
    if (rating > highest) {
      highest = rating;
      choice = plan;
    }
    if (rated >= budget) break;
  }
  return choice.first;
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

/** What the enemies of a side can still take. */
function toughness({ squads }: BattleState, side: Side): number {
  return squads
    .filter((squad) => squad.side !== side && isStanding(squad))
    .reduce((sum, { health, shield }) => sum + health + shield, 0);
}

function pullsLever(rules: Rules, { obstacles }: BattleState, command: BattleCommand): boolean {
  const obstacle = command.type === "hitObstacle" ? obstacles[hexKey(command.target)] : undefined;
  return obstacle !== undefined && obstacleDef(rules, obstacle).lever !== undefined;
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
