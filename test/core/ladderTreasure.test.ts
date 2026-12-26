// Chests in the battles of a ladder (GAME_DESIGN §6): where they lie, and who keeps what was in them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBattle, findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import { ladderBattle, treasureOf } from "../../src/core/ladderBattle.ts";
import type { LadderDef, StoryPack } from "../../src/story/types.ts";
import story from "../fixtures/stories/mini/story.ts";

const mini: StoryPack = story;
const roster = findLadder(mini, "roster") as LadderDef;
const def: LadderDef = {
  ...roster,
  treasure: { from: 3, chance: 100, features: [{ obstacle: "safe", count: [1, 1], columns: [3, 4] }] },
};
const army = (won: number): LadderState => ({
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 5 }),
  squads: [{ id: "a1", unit: "welder", experience: 0 }],
  won,
});
const safes = (ladder: LadderDef, won: number) =>
  Object.values(ladderBattle(mini, ladder, army(won)).battle?.obstacles ?? {}).filter((id) => id === "safe");

test("chests lie on the board in pairs, from the battle on that the ladder names", () => {
  assert.equal(treasureOf(def, army(1)).length, 0);
  assert.equal(safes(def, 2).length, 2);
  assert.equal(safes(roster, 2).length, 0);
});

test("whoever wins keeps what was in them, after a defeat it is lost", () => {
  const { battle } = ladderBattle(mini, def, army(2));
  assert.ok(battle);
  const end = (winner: "attacker" | "defender") =>
    afterBattle(mini, def, army(2), {
      ...battle,
      winner,
      spoils: { attacker: { credits: 4 }, defender: {} },
    });
  const won = end("attacker");
  assert.deepEqual(won.report.found, { credits: 4 });
  assert.equal(won.state.purse.credits, 30 + 50 + 4);
  const lost = end("defender");
  assert.equal(lost.report.found, undefined);
  assert.equal(lost.state.purse.credits, 30 + 5);
});
