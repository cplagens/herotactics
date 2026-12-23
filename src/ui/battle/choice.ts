// What a tapped hex means in a battle: turns the chosen action and a hex into a command. Knows no rules, it only
// searches what the session calls legal.

import type { BattleState } from "../../core/battle/state.ts";
import { isStanding } from "../../core/battle/state.ts";
import type { BattleCommand, Command } from "../../core/commands.ts";
import { type Hex, sameHex } from "../../core/hex.ts";

/** `basic`: move and attack, no button needed for either. */
export type Action =
  | { readonly kind: "basic" }
  | { readonly kind: "ability"; readonly ability: number }
  | { readonly kind: "spell"; readonly spell: string };

export const BASIC: Action = { kind: "basic" };

export function sameAction(a: Action, b: Action): boolean {
  if (a.kind === "ability") return b.kind === "ability" && a.ability === b.ability;
  if (a.kind === "spell") return b.kind === "spell" && a.spell === b.spell;
  return b.kind === "basic";
}

/** Which button belongs to a command. */
export function actionOf(command: BattleCommand): Action {
  if (command.type === "useAbility") return { kind: "ability", ability: command.ability };
  return command.type === "castSpell" ? { kind: "spell", spell: command.spell } : BASIC;
}

/** The hex a command points at, null if it has none. */
export function targetHex(battle: BattleState, command: BattleCommand): Hex | null {
  switch (command.type) {
    case "moveSquad":
      return command.to;
    case "attack":
      return battle.squads.find(({ id }) => id === command.target)?.hex ?? null;
    case "useAbility":
    case "castSpell":
      return command.target;
    case "wait":
    case "endTurn":
    case "retreat":
      return null;
  }
}

/** The legal commands of an action. Attacks come before moves: whoever steps through them sees those first. */
export function commandsOf(action: Action, legal: readonly Command[]): BattleCommand[] {
  if (action.kind === "ability") {
    return legal.flatMap((command) =>
      command.type === "useAbility" && command.ability === action.ability ? [command] : [],
    );
  }
  if (action.kind === "spell") {
    return legal.flatMap((command) =>
      command.type === "castSpell" && command.spell === action.spell ? [command] : [],
    );
  }
  return [
    ...legal.filter((command) => command.type === "attack"),
    ...legal.filter((command) => command.type === "moveSquad"),
  ];
}

export function commandAt(
  action: Action,
  battle: BattleState,
  legal: readonly Command[],
  hex: Hex,
): BattleCommand | null {
  const matches = (command: BattleCommand) => {
    const target = targetHex(battle, command);
    return target !== null && sameHex(target, hex);
  };
  return commandsOf(action, legal).find(matches) ?? endAt(action, battle, legal, hex);
}

/**
 * "Done here": the active squad itself, once it has moved. Not before, because whoever taps a squad to look at it
 * would lose its turn with a second tap.
 */
function endAt(
  action: Action,
  battle: BattleState,
  legal: readonly Command[],
  hex: Hex,
): BattleCommand | null {
  const active = battle.squads.find(({ id }) => id === battle.active);
  if (action.kind !== "basic" || !battle.moved || !active || !sameHex(active.hex, hex)) return null;
  return legal.find((command) => command.type === "endTurn") ?? null;
}

/** The end of the turn, if nothing else is left to do. */
export function onlyEnd(legal: readonly Command[]): BattleCommand | null {
  const [first] = legal;
  return legal.length === 1 && first?.type === "endTurn" ? first : null;
}

/** What the player probably wanted on a hex where nothing is legal, so that the rules can say why not. */
export function wishAt(action: Action, battle: BattleState, hex: Hex): BattleCommand | null {
  const active = battle.squads.find(({ id }) => id === battle.active);
  if (!active) return null;
  const squad = active.id;
  if (action.kind === "ability") return { type: "useAbility", squad, ability: action.ability, target: hex };
  if (action.kind === "spell") return { type: "castSpell", squad, spell: action.spell, target: hex };
  const other = battle.squads.find((candidate) => isStanding(candidate) && sameHex(candidate.hex, hex));
  if (!other) return { type: "moveSquad", squad, to: hex };
  // Tapping an own squad asks about it, nothing else
  return other.side === active.side ? null : { type: "attack", squad, target: other.id };
}
