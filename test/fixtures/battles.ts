// Named battles for `npm run battle -- <name>`. Add one when a situation is worth looking at.
// `steps` are the commands in the short form of scripts/lib/battle-text.mjs: "1,2" move, "d1" attack,
// "pull@3,2" ability or spell, "end".
import { battleGame } from "../../src/core/battle/fromStory.ts";
import { readMap } from "../../src/core/map.ts";
import type { Rules } from "../../src/core/rules.ts";
import type { GameState } from "../../src/core/state.ts";
import { battles as ebbBattles } from "../../stories/great-ebb/battles.ts";
import { shoals } from "../../stories/great-ebb/maps/shoals.ts";
import ebb from "../../stories/great-ebb/story.ts";
import { at, battleOf, raised, rules } from "./battle.ts";

function storyBattle(name: string) {
  const def = ebbBattles.find(({ id }) => id === name);
  if (!def) throw new Error(`The first story has lost its battle "${name}"`);
  return def;
}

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
  /** The first story: dry against wet, one of each tier-1 line, around the ford: a flooded hex, a pull next to the dockhands, heal. */
  ford: {
    rules: ebb,
    state: battleGame(ebb, storyBattle("ford"), {
      controllers: { league: "human", deepfolk: "ai" },
      difficulty: "hardest",
      seed: 1,
    }),
    steps:
      "end end changeTerrain@7,3 3,3 end end 2,4 end 7,4 end 7,3 end 5,4 end 2,3 pull@5,4 end d2 end 3,4 heal@3,3",
  },
  /** Barriers: the line drawers keep dockhands away from the slingers. */
  saltline: {
    rules: ebb,
    state: battleGame(ebb, storyBattle("saltline"), {
      controllers: { saltorder: "human", league: "ai" },
      difficulty: "hardest",
      seed: 1,
    }),
    steps: "",
  },
  /** Area damage: a blast into a group, an own squad among them, and a turn of reloading. */
  gunners: {
    rules: ebb,
    state: battleOf(
      [at("league.gunner", 3, 3), at("league.dockhand", 5, 3)],
      [at("deepfolk.tideguard", 6, 3), at("deepfolk.singer", 7, 3)],
      {},
      { rules: ebb, board: readMap(shoals), attacker: "league", defender: "deepfolk" },
    ),
    steps: "end end end blast@6,3 end end end",
  },
  /** One hero and one front squad each: all four spells of the first story. */
  heroes: {
    rules: ebb,
    state: battleOf(
      [at("league.harbourmaster", 2, 4), at("league.dockhand", 3, 3)],
      [at("deepfolk.oracle", 7, 4), at("deepfolk.tideguard", 6, 4)],
      { d2: { health: 12 } },
      { rules: ebb, board: readMap(shoals), attacker: "league", defender: "deepfolk" },
    ),
    steps: "wellspring@6,4 chain@6,4 d2 end 6,4 surge@3,3 breakwater@2,4",
  },
};
