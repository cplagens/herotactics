// How well the battle AI plays at each difficulty (ARCHITECTURE §6, GAME_DESIGN §7). Never through better values.
import { applyBattle } from "../../core/battle/apply.ts";
import type { BattleCommand } from "../../core/commands.ts";
import type { Rules } from "../../core/rules.ts";
import type { Difficulty } from "../../core/state.ts";
import type { PlayerView } from "../../core/visibility.ts";
import { chooseBattleCommand } from "./choose.ts";
import { givesUp } from "./giveUp.ts";

export type Skill = {
  /** Rated states for one command. A number and not a time, so that every computer plays the same. */
  readonly budget: number;
  /** Percent of the commands that are not the best one found. */
  readonly mistakes: number;
  /** Turns of the enemy that are played through before a plan is rated. Without: only the next one. */
  readonly ahead?: number;
};

export const SKILLS: Readonly<Record<Difficulty, Skill>> = {
  easy: { budget: 1, mistakes: 35 },
  normal: { budget: 800, mistakes: 15 },
  hard: { budget: 3000, mistakes: 5 },
  hardest: { budget: 6000, mistakes: 0, ahead: 3 },
};

/**
 * The next command for the active squad, as well as the difficulty of the game allows. Gives up a hopeless battle, but
 * never for a person who has only handed over their side.
 */
export function playBattle(rules: Rules, view: PlayerView): BattleCommand {
  if (!view.battle) throw new Error("The AI was asked without a battle");
  const { active, sides, squads } = view.battle;
  const squad = squads.find(({ id }) => id === active);
  if (squad && view.controllers[sides[squad.side]] !== "human" && givesUp(rules, view.battle)) {
    return { type: "retreat", squad: active };
  }
  return chooseBattleCommand(rules, view.battle, skillIn(view), view.random);
}

/** The whole turn the strongest AI would play in this place: a move and its action, or only one of them. */
export function adviseBattle(rules: Rules, view: PlayerView): BattleCommand[] {
  if (!view.battle) throw new Error("The AI was asked without a battle");
  const first = chooseBattleCommand(rules, view.battle, SKILLS.hardest, view.random);
  // An order is a suggestion of its own: what comes next can be asked again
  if (first.type !== "moveSquad") return [first];
  const moved = applyBattle(rules, view.battle, first);
  if (!moved.ok) throw new Error(`A legal command was refused: ${moved.reason}`);
  if (moved.battle.active !== first.squad || moved.battle.winner) return [first];
  return [first, chooseBattleCommand(rules, moved.battle, SKILLS.hardest, view.random)];
}

/** Between two AIs the level must not matter: it would shift the balance on the world map. */
export function skillIn({ battle, controllers, difficulty }: PlayerView): Skill {
  const against = battle && Object.values(battle.sides).some((faction) => controllers[faction] === "human");
  return SKILLS[against ? difficulty.battle : "normal"];
}
