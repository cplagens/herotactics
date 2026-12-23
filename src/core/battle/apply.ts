// Battle commands: checks, effects and the change of turns.
import type { BattleCommand, GameEvent, RuleError } from "../commands.ts";
import type { Rules } from "../rules.ts";
import { abilityTargets, applyAbility } from "./abilities.ts";
import { attackTargets, canReach, strike } from "./attack.ts";
import { startTurn } from "./effects.ts";
import { evenLuck, type Luck } from "./luck.ts";
import { movePath, moveTargets } from "./move.ts";
import { turnQueue } from "./order.ts";
import { castSpell, spellTargets } from "./spells.ts";
import { type BattleState, changeSquad, findSquad, isStanding, type Side } from "./state.ts";

type BattleResult =
  | { readonly ok: true; readonly battle: BattleState; readonly events: readonly GameEvent[] }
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
      return {
        ok: true,
        battle: { ...changeSquad(battle, squad.id, { hex }), moved: true },
        events: [{ type: "squadMoved", squad: squad.id, path: path.hexes }],
      };
    }
    case "attack": {
      const target = findSquad(battle, command.target);
      if (!target || !isStanding(target) || target.side === squad.side) return illegal("noTarget");
      if (!canReach(rules, squad, target)) return illegal("outOfRange");
      const result = strike(rules, battle, squad, target, luck);
      return nextTurn(rules, result.battle, result.events);
    }
    case "useAbility": {
      const result = applyAbility(rules, battle, squad, command.ability, command.target, luck);
      return typeof result === "string" ? illegal(result) : nextTurn(rules, result.battle, result.events);
    }
    case "castSpell": {
      const result = castSpell(rules, battle, squad, command.spell, command.target, luck);
      return typeof result === "string" ? illegal(result) : nextTurn(rules, result.battle, result.events);
    }
    case "endTurn":
      return nextTurn(rules, battle, []);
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
    ...abilityTargets(rules, battle, squad).map(
      (use): BattleCommand => ({ type: "useAbility", squad: squad.id, ...use }),
    ),
    ...spellTargets(rules, battle, squad).map(
      (cast): BattleCommand => ({ type: "castSpell", squad: squad.id, ...cast }),
    ),
    { type: "endTurn", squad: squad.id },
  ];
}

function nextTurn(rules: Rules, before: BattleState, soFar: readonly GameEvent[]): BattleResult {
  const events = [...soFar];
  let battle: BattleState = { ...changeSquad(before, before.active, { acted: true }), moved: false };

  // More than once only if poison routs the squad whose turn begins
  for (;;) {
    const winner = winnerOf(battle);
    if (winner) {
      events.push({ type: "battleEnded", winner });
      return { ok: true, battle: { ...battle, winner }, events };
    }

    let [next] = turnQueue(rules, battle).current;
    if (!next) {
      const squads = battle.squads.map((squad) => ({ ...squad, acted: false, countered: false }));
      battle = { ...battle, squads, round: battle.round + 1 };
      events.push({ type: "roundStarted", round: battle.round });
      [next] = turnQueue(rules, battle).current;
    }
    if (!next) throw new Error("Nobody is left to act");
    const started = startTurn(battle, next.id);
    battle = started.battle;
    events.push(...started.events);
    if (findSquad(battle, next.id)?.health) return { ok: true, battle, events };
  }
}

function winnerOf(battle: BattleState): Side | null {
  const stands = (side: Side) => battle.squads.some((squad) => squad.side === side && isStanding(squad));
  if (!stands("defender")) return "attacker";
  return stands("attacker") ? null : "defender";
}
