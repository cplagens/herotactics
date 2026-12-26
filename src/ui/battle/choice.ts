// What a tapped hex means in a battle: turns the chosen action and a hex into a command. Decides nothing about rules,
// it only searches what the session calls legal.

import type { BattleState } from "../../core/battle/state.ts";
import { isStanding } from "../../core/battle/state.ts";
import type { BattleCommand, Command } from "../../core/commands.ts";
import { type Hex, hexKey, sameHex } from "../../core/hex.ts";
import { type Rules, spellDef, unitDef } from "../../core/rules.ts";

/** `basic`: move, attack and heal others, no button needed for any of them. */
export type Action =
  | { readonly kind: "basic" }
  | { readonly kind: "ability"; readonly ability: number }
  | { readonly kind: "spell"; readonly spell: string }
  /** Without a target: the button itself does it, with a second press. */
  | { readonly kind: "order" };

export const BASIC: Action = { kind: "basic" };

export function sameAction(a: Action, b: Action): boolean {
  if (a.kind === "ability") return b.kind === "ability" && a.ability === b.ability;
  if (a.kind === "spell") return b.kind === "spell" && a.spell === b.spell;
  return a.kind === b.kind;
}

/** Which button belongs to a command. */
export function actionOf(command: BattleCommand): Action {
  if (command.type === "useAbility") return { kind: "ability", ability: command.ability };
  if (command.type === "giveOrder") return { kind: "order" };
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
    case "hitObstacle":
      return command.target;
    case "wait":
    case "endTurn":
    case "retreat":
    case "giveOrder":
    case "takeBoon":
      return null;
  }
}

/** The ability with which the active squad heals, null if it has none. */
export function healingOf(rules: Rules, battle: BattleState): number | null {
  const active = battle.squads.find(({ id }) => id === battle.active);
  const index = active
    ? (unitDef(rules, active.unit).abilities ?? []).findIndex(({ use }) => use === "heal")
    : -1;
  return index < 0 ? null : index;
}

/**
 * Others the active squad can heal without a button. Not itself: a tap on the active squad ends its turn, so for that
 * the button remains.
 */
function healsOf(rules: Rules, battle: BattleState, legal: readonly Command[]): BattleCommand[] {
  const healing = healingOf(rules, battle);
  const own = battle.squads.find(({ id }) => id === battle.active)?.hex;
  return legal.flatMap((command) =>
    command.type === "useAbility" && command.ability === healing && own && !sameHex(command.target, own)
      ? [command]
      : [],
  );
}

type Targeted = Extract<BattleCommand, { type: "useAbility" | "castSpell" }>;

/** Whether a command of the active squad heals someone. */
export function heals(rules: Rules, battle: BattleState, command: BattleCommand): command is Targeted {
  if (command.type === "castSpell") return spellDef(rules, command.spell).use === "heal";
  const unit = battle.squads.find(({ id }) => id === battle.active)?.unit;
  if (command.type !== "useAbility" || unit === undefined) return false;
  return unitDef(rules, unit).abilities?.[command.ability]?.use === "heal";
}

/** The legal commands of an action. Moves come last: whoever steps through them sees attacks and healing first. */
export function commandsOf(
  rules: Rules,
  battle: BattleState,
  action: Action,
  legal: readonly Command[],
): BattleCommand[] {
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
  if (action.kind === "order") return legal.filter((command) => command.type === "giveOrder");
  return [
    ...legal.filter((command) => command.type === "attack"),
    ...healsOf(rules, battle, legal),
    ...legal.filter((command) => command.type === "hitObstacle"),
    ...legal.filter((command) => command.type === "moveSquad"),
  ];
}

export function commandAt(
  rules: Rules,
  battle: BattleState,
  action: Action,
  legal: readonly Command[],
  hex: Hex,
): BattleCommand | null {
  const matches = (command: BattleCommand) => {
    const target = targetHex(battle, command);
    return target !== null && sameHex(target, hex);
  };
  return commandsOf(rules, battle, action, legal).find(matches) ?? endAt(action, battle, legal, hex);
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

/** The end of the turn, if nothing else is left to do. An order keeps for the next squad: nobody shall have to say no to it. */
export function onlyEnd(legal: readonly Command[]): BattleCommand | null {
  const [first, ...others] = legal.filter(({ type }) => type !== "giveOrder" && type !== "takeBoon");
  return others.length === 0 && first?.type === "endTurn" ? first : null;
}

/** What the player probably wanted on a hex where nothing is legal, so that the rules can say why not. */
export function wishAt(rules: Rules, battle: BattleState, action: Action, hex: Hex): BattleCommand | null {
  const active = battle.squads.find(({ id }) => id === battle.active);
  if (!active) return null;
  const squad = active.id;
  if (action.kind === "ability") return { type: "useAbility", squad, ability: action.ability, target: hex };
  if (action.kind === "spell") return { type: "castSpell", squad, spell: action.spell, target: hex };
  const other = battle.squads.find((candidate) => isStanding(candidate) && sameHex(candidate.hex, hex));
  if (battle.obstacles[hexKey(hex)]) return { type: "hitObstacle", squad, target: hex };
  if (!other) return { type: "moveSquad", squad, to: hex };
  if (other.side !== active.side) return { type: "attack", squad, target: other.id };
  // Tapping an own squad asks about it, unless it is wounded and a healer is looking at it
  const healing = healingOf(rules, battle);
  const wounded = other.id !== squad && other.health < unitDef(rules, other.unit).health;
  return healing !== null && wounded ? { type: "useAbility", squad, ability: healing, target: hex } : null;
}
