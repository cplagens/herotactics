// What makes a boss (GAME_DESIGN §6). Of `mini`: the hulk is steady and has 50 fury, health 40, attack 11.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset } from "../../../src/core/hex.ts";
import { startLadder } from "../../../src/core/ladder.ts";
import { bossOf, foeOf, foesOf } from "../../../src/core/ladderBattle.ts";
import type { LadderDef } from "../../../src/story/types.ts";
import { at, battleOf, play, refusal } from "../../fixtures/battle.ts";
import mini from "../../fixtures/stories/mini/story.ts";

test("nobody can shove whoever is steady, neither friend nor foe", () => {
  const push = { type: "useAbility", squad: "a1", ability: 1, target: fromOffset(1, 2) } as const;
  assert.equal(refusal(battleOf([at("winch", 0, 2)], [at("hulk", 1, 2)]), push), "steady");
  assert.equal(
    refusal(battleOf([at("winch", 0, 2), at("hulk", 1, 2)], [at("welder", 4, 2)]), push),
    "steady",
  );
  assert.equal(refusal(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]), push), null);
});

test("fury makes stronger below half health what makes others weaker", () => {
  const hits = (health: number) => {
    const start = battleOf([at("hulk", 0, 2)], [at("welder", 1, 2)], { a1: { health }, d1: { shield: 90 } });
    const [event] = play(start, { type: "attack", squad: "a1", target: "d1" }).events;
    return event?.type === "squadHit" ? event.absorbed : null;
  };
  assert.deepEqual([hits(40), hits(20), hits(19)], [8, 8, 12]);
});

test("the leader of the enemies comes only to battles that say so, besides the others", () => {
  const [ladder] = mini.ladders ?? [];
  assert.ok(ladder);
  const bosses = Object.fromEntries(Object.keys(ladder.armies).map((id) => [id, "hulk"]));
  const [first, ...others] = ladder.steps;
  assert.ok(first);
  const def: LadderDef = { ...ladder, bosses, steps: [{ ...first, boss: true }, ...others] };
  const [faction = ""] = Object.keys(def.armies);
  const state = startLadder(def, { faction, difficulty: "normal", seed: 1 });
  assert.notEqual(foeOf(def, state), faction);
  assert.equal(bossOf(def, state), "hulk");
  assert.deepEqual(foesOf(mini, def, state), [...foesOf(mini, ladder, state), "hulk"]);
  assert.equal(bossOf(def, { ...state, won: 1 }), null);
});
