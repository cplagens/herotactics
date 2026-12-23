// How well the battle AI plays at each difficulty (ARCHITECTURE §6, GAME_DESIGN §7). Never through better values.
import type { BattleCommand } from "../../core/commands.ts";
import type { Rules } from "../../core/rules.ts";
import type { Difficulty } from "../../core/state.ts";
import type { PlayerView } from "../../core/visibility.ts";
import { chooseBattleCommand } from "./choose.ts";

export type Skill = {
  /** Rated states for one command. A number and not a time, so that every computer plays the same. */
  readonly budget: number;
  /** Percent of the commands that are not the best one found. */
  readonly mistakes: number;
};

export const SKILLS: Readonly<Record<Difficulty, Skill>> = {
  easy: { budget: 1, mistakes: 35 },
  normal: { budget: 800, mistakes: 15 },
  hard: { budget: 3000, mistakes: 5 },
  hardest: { budget: 12000, mistakes: 0 },
};

/** The next command for the active squad, as well as the difficulty of the game allows. */
export function playBattle(rules: Rules, view: PlayerView): BattleCommand {
  if (!view.battle) throw new Error("The AI was asked without a battle");
  return chooseBattleCommand(rules, view.battle, skillIn(view), view.random);
}

/** Between two AIs the level must not matter: it would shift the balance on the world map. */
export function skillIn({ battle, controllers, difficulty }: PlayerView): Skill {
  const against = battle && Object.values(battle.sides).some((faction) => controllers[faction] === "human");
  return SKILLS[against ? difficulty.battle : "normal"];
}
