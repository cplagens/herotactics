// Battle commands: checks, effects and the change of turns.
import type { BattleCommand, BattleEvent, RuleError } from "../commands.ts";
import type { Rules } from "../rules.ts";
import { abilityTargets, applyAbility } from "./abilities.ts";
import { attackTargets, canReach, strike } from "./attack.ts";
import { endBarriers } from "./barrier.ts";
import { boonsNow, takeBoon } from "./boons.ts";
import { closeRing } from "./closing.ts";
import { endOnGround } from "./current.ts";
import { startTurn } from "./effects.ts";
import { endFires } from "./fire.ts";
import { arrive } from "./gate.ts";
import { countPoint } from "./goal.ts";
import { evenLuck, type Luck } from "./luck.ts";
import { rollIn } from "./mist.ts";
import { movePath, moveTargets } from "./move.ts";
import { hitObstacle, obstacleTargets } from "./obstacles.ts";
import { turnQueue } from "./order.ts";
import { giveOrder, orderRefusal } from "./orders.ts";
import { awaits, callReserves } from "./reserves.ts";
import { retreat, retreatRefusal } from "./retreat.ts";
import { turnGround } from "./rhythm.ts";
import { castSpell, spellTargets } from "./spells.ts";
import { growGround } from "./spreading.ts";
import {
  type BattleState,
  changeSquad,
  findSquad,
  isStanding,
  otherSide,
  type Side,
  type Squad,
} from "./state.ts";
import { fallStones } from "./strikes.ts";
import { breakGround } from "./upheaval.ts";
import { nextWave } from "./waves.ts";
import { blow } from "./wind.ts";

type BattleResult =
  | { readonly ok: true; readonly battle: BattleState; readonly events: readonly BattleEvent[] }
  | { readonly ok: false; readonly reason: RuleError };

const illegal = (reason: RuleError): BattleResult => ({ ok: false, reason });

/** Without `luck`, hits do what they do on average: only a real move in a game has any. */
export function applyBattle(
  rules: Rules,
  battle: BattleState,
  command: BattleCommand,
  luck: Luck = evenLuck,
): BattleResult {
  if (battle.winner) return illegal("battleOver");
  const squad = findSquad(battle, command.squad);
  if (!squad || squad.id !== battle.active) return illegal("notActive");

  switch (command.type) {
    case "moveSquad": {
      if (battle.moved) return illegal("alreadyMoved");
      const path = movePath(rules, battle, squad, command.to);
      if (!path) return illegal("unreachable");
      // The hex from the path, not from the command: commands may come from another device
      const hex = path.hexes.at(-1) ?? squad.hex;
      const caught = arrive(rules, { ...changeSquad(battle, squad.id, { hex }), moved: true }, squad.id);
      const events: BattleEvent[] = [
        { type: "squadMoved", squad: squad.id, path: path.hexes },
        ...caught.events,
      ];
      if (!findSquad(caught.battle, squad.id)?.health) return nextTurn(rules, battle, caught.battle, events);
      const broken = breakGround(rules, battle, caught.battle);
      return { ok: true, battle: broken.battle, events: [...events, ...broken.events] };
    }
    case "attack": {
      const target = findSquad(battle, command.target);
      if (!target || !isStanding(target) || target.side === squad.side) return illegal("noTarget");
      if (!canReach(rules, battle, squad, target)) return illegal("outOfRange");
      const result = strike(rules, battle, squad, target, luck);
      return nextTurn(rules, battle, result.battle, result.events);
    }
    case "useAbility": {
      const result = applyAbility(rules, battle, squad, command.ability, command.target, luck);
      return typeof result === "string"
        ? illegal(result)
        : nextTurn(rules, battle, result.battle, result.events);
    }
    case "hitObstacle": {
      const result = hitObstacle(rules, battle, squad, command.target, luck);
      return typeof result === "string"
        ? illegal(result)
        : nextTurn(rules, battle, result.battle, result.events);
    }
    case "castSpell": {
      const result = castSpell(rules, battle, squad, command.spell, command.target, luck);
      return typeof result === "string"
        ? illegal(result)
        : nextTurn(rules, battle, result.battle, result.events);
    }
    case "giveOrder": {
      const given = giveOrder(rules, battle, squad);
      if (typeof given === "string") return illegal(given);
      const broken = breakGround(rules, battle, given.battle);
      const came = nextWave(rules, broken.battle, false);
      const called = callReserves(rules, came?.battle ?? broken.battle, false);
      const after = called.battle;
      const events = [...given.events, ...broken.events, ...(came?.events ?? []), ...called.events];
      const winner = winnerOf(after);
      if (winner)
        return {
          ok: true,
          battle: { ...after, winner },
          events: [...events, { type: "battleEnded", winner }],
        };
      // What breaks around a leader can take whoever has given it
      if (!findSquad(after, squad.id)?.health) return nextTurn(rules, after, after, events);
      return { ok: true, battle: after, events };
    }
    case "takeBoon": {
      const taken = takeBoon(rules, battle, squad, command.boon);
      return typeof taken === "string"
        ? illegal(taken)
        : { ok: true, battle: taken.battle, events: taken.events };
    }
    case "wait": {
      const reason = waitRefusal(rules, battle, squad);
      if (reason) return illegal(reason);
      return nextTurn(rules, battle, battle, [{ type: "squadWaited", squad: squad.id }], { waited: true });
    }
    case "endTurn": {
      if (battle.moved) return nextTurn(rules, battle, battle, []);
      const events: BattleEvent[] = [{ type: "squadDefended", squad: squad.id }];
      return nextTurn(rules, battle, battle, events, { acted: true, defending: true });
    }
    case "retreat": {
      const reason = retreatRefusal(battle);
      if (reason) return illegal(reason);
      const left = retreat(rules, battle, squad.side);
      const winner = otherSide(squad.side);
      const events: BattleEvent[] = [...left.events, { type: "battleEnded", winner }];
      return { ok: true, battle: { ...left.battle, winner }, events };
    }
  }
}

/** Everything the active squad can do, in a fixed order. */
export function legalBattleCommands(rules: Rules, battle: BattleState): BattleCommand[] {
  const squad = findSquad(battle, battle.active);
  if (battle.winner || !squad) return [];
  const moves = battle.moved ? [] : moveTargets(rules, battle, squad);
  return [
    ...moves.map((to): BattleCommand => ({ type: "moveSquad", squad: squad.id, to })),
    ...attackTargets(rules, battle, squad).map(
      (target): BattleCommand => ({ type: "attack", squad: squad.id, target: target.id }),
    ),
    ...obstacleTargets(rules, battle, squad).map(
      (target): BattleCommand => ({ type: "hitObstacle", squad: squad.id, target }),
    ),
    ...abilityTargets(rules, battle, squad).map(
      (use): BattleCommand => ({ type: "useAbility", squad: squad.id, ...use }),
    ),
    ...spellTargets(rules, battle, squad).map(
      (cast): BattleCommand => ({ type: "castSpell", squad: squad.id, ...cast }),
    ),
    ...(orderRefusal(rules, battle, squad.side) ? [] : [{ type: "giveOrder", squad: squad.id } as const]),
    ...boonsNow(rules, battle, squad).map(
      ({ id }): BattleCommand => ({ type: "takeBoon", squad: squad.id, boon: id }),
    ),
    { type: "endTurn", squad: squad.id },
    ...(waitRefusal(rules, battle, squad) ? [] : [{ type: "wait", squad: squad.id } as const]),
    ...(retreatRefusal(battle) ? [] : [{ type: "retreat", squad: squad.id } as const]),
  ];
}

function waitRefusal(rules: Rules, battle: BattleState, squad: Squad): RuleError | null {
  if (battle.moved) return "alreadyMoved";
  if (squad.waited) return "alreadyWaited";
  return turnQueue(rules, battle).current.length > 1 ? null : "nobodyLeft";
}

/** `start`: as it was before the command. `ending`: what becomes of the squad whose turn is over. */
function nextTurn(
  rules: Rules,
  start: BattleState,
  before: BattleState,
  soFar: readonly BattleEvent[],
  ending: Partial<Squad> = { acted: true },
): BattleResult {
  let battle: BattleState = { ...changeSquad(before, before.active, ending), moved: false };
  // Whoever waits is not done yet and may still get away
  const rested = ending.acted ? endOnGround(rules, battle, battle.active) : { battle, events: [] };
  const broken = breakGround(rules, start, rested.battle);
  battle = broken.battle;
  const events = [...soFar, ...rested.events, ...broken.events];

  // More than once only if poison routs the squad whose turn begins
  for (;;) {
    const cleared = nextWave(rules, battle, false);
    if (cleared) {
      battle = cleared.battle;
      events.push(...cleared.events);
    }
    const called = callReserves(rules, battle, false);
    battle = called.battle;
    events.push(...called.events);
    const winner = winnerOf(battle);
    if (winner) {
      events.push({ type: "battleEnded", winner });
      return { ok: true, battle: { ...battle, winner }, events };
    }

    let [next] = turnQueue(rules, battle).current;
    if (!next) {
      const fresh = { acted: false, waited: false, countered: false };
      const squads = battle.squads.map((squad) => ({ ...squad, ...fresh }));
      battle = { ...battle, squads, round: battle.round + 1 };
      events.push({ type: "roundStarted", round: battle.round });
      if (battle.deadline !== null && battle.round > battle.deadline) {
        events.push({ type: "battleEnded", winner: "defender" });
        return { ok: true, battle: { ...battle, winner: "defender" }, events };
      }
      // Before points are counted: whoever is gone holds nothing
      for (const happens of [fallStones, turnGround, growGround, blow, rollIn]) {
        const done = happens(rules, battle);
        if (done.events.length === 0) continue;
        const cracked = breakGround(rules, battle, done.battle);
        battle = cracked.battle;
        events.push(...done.events, ...cracked.events);
        const last = winnerOf(battle);
        // Whoever has beaten a wave is not done with the others
        if (last && !(last === "attacker" && battle.waves?.coming.length)) {
          events.push({ type: "battleEnded", winner: last });
          return { ok: true, battle: { ...battle, winner: last }, events };
        }
      }
      const counted = countPoint(battle);
      battle = counted.battle;
      events.push(...counted.events);
      if (counted.winner) {
        events.push({ type: "battleEnded", winner: counted.winner });
        return { ok: true, battle: { ...battle, winner: counted.winner }, events };
      }
      const late = nextWave(rules, battle, true);
      if (late) {
        battle = late.battle;
        events.push(...late.events);
      }
      const riders = callReserves(rules, battle, true);
      battle = riders.battle;
      events.push(...riders.events);
      const closed = closeRing(rules, battle);
      battle = closed.battle;
      events.push(...closed.events);
      const ended = endBarriers(battle);
      battle = ended.battle;
      const out = endFires(battle);
      battle = out.battle;
      events.push(...ended.events, ...out.events);
      [next] = turnQueue(rules, battle).current;
    }
    if (!next) throw new Error("Nobody is left to act");
    const started = startTurn(battle, next.id);
    // Poison can do it as well. It spares the squad whose turn begins, because only that one was poisoned now
    const erupted = breakGround(rules, battle, started.battle);
    battle = erupted.battle;
    events.push(...started.events, ...erupted.events);
    if (findSquad(battle, next.id)?.health) return { ok: true, battle, events };
  }
}

function winnerOf(battle: BattleState): Side | null {
  const { captains } = battle;
  const counts = ({ id, side }: Squad) => !captains || captains.ids[side] === id;
  const stands = (side: Side) =>
    // Whoever is still to come goes on fighting
    awaits(battle, side) ||
    battle.squads.some((squad) => squad.side === side && isStanding(squad) && counts(squad));
  const [attacker, defender] = [stands("attacker"), stands("defender")];
  // A chain of blasts can take the last ones of both sides: then it is the victory of whoever set it off
  if (!attacker && !defender && battle.waves?.coming.length) return "defender";
  if (!attacker && !defender) return findSquad(battle, battle.active)?.side ?? "attacker";
  if (!defender) return "attacker";
  return attacker ? null : "defender";
}
