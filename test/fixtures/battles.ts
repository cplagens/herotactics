// Named battles for `npm run battle -- <name>`. Add one when a situation is worth looking at.
// `steps` are the commands in the short form of scripts/lib/battle-text.mjs: "1,2" move, "d1" attack,
// "pull@3,2" ability, "end".
import type { Rules } from "../../src/core/rules.ts";
import type { GameState } from "../../src/core/state.ts";
import { at, battleOf, raised, rules } from "./battle.ts";

export type NamedBattle = { readonly rules: Rules; readonly state: GameState; readonly steps: string };

export const battles: Readonly<Record<string, NamedBattle>> = {
  /** One against one, up to the end: moves, counterattacks, the wounded modifier, a victory. */
  duel: {
    rules,
    state: battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]),
    steps: "2,2 end 3,2 a1 d1 a1 d1",
  },
  /** Position: one squad binds the target, the other climbs and flanks it from high ground. */
  pincer: {
    rules,
    state: battleOf([at("welder", 4, 0), at("welder", 0, 2)], [at("welder", 3, 2)]),
    steps: "4,2 d1 end 2,2 d1",
  },
  /** Abilities: poison, pull off a cliff, shield, heal, a new wall. */
  abilities: {
    rules,
    state: raised(
      battleOf(
        [at("chemist", 1, 2), at("winch", 0, 2), at("medic", 0, 3)],
        [at("welder", 3, 2), at("slinger", 4, 4)],
        { a2: { health: 9 } },
      ),
      3,
      2,
      3,
    ),
    steps: "end poison@3,2 pull@3,2 heal@0,2 end end changeTerrain@2,1 end shield@0,2",
  },
  /** Two against two in the opening position, for trying out moves with `--do`. */
  skirmish: {
    rules,
    state: battleOf([at("welder", 0, 1), at("slinger", 0, 3)], [at("welder", 4, 1), at("slinger", 4, 3)]),
    steps: "",
  },
};
