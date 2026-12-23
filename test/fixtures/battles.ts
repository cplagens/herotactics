// Named battles for `npm run battle -- <name>`. Add one when a situation is worth looking at.
// `steps` are the commands in the short form of scripts/lib/battle-text.mjs: "1,2" move, "d1" attack, "end".
import type { Rules } from "../../src/core/rules.ts";
import type { GameState } from "../../src/core/state.ts";
import { at, battleOf, rules } from "./battle.ts";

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
  /** Two against two in the opening position, for trying out moves with `--do`. */
  skirmish: {
    rules,
    state: battleOf([at("welder", 0, 1), at("slinger", 0, 3)], [at("welder", 4, 1), at("slinger", 4, 3)]),
    steps: "",
  },
};
