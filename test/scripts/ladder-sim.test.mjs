import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { armyAt, ladderJobs, ladderText, playStep } from "../../scripts/lib/ladder-sim.mjs";
import { readPack, storiesRoot } from "../../scripts/lib/stories.mjs";
import mini from "../fixtures/stories/mini/story.ts";

const [ladder] = mini.ladders;

test("each battle with each faction, the long ones first", () => {
  const jobs = ladderJobs(ladder, { games: 1, seed: 3 });
  assert.equal(jobs.length, 6);
  assert.deepEqual(jobs[0], { faction: "amber", step: 2, seed: 3 });
});

test("the army has grown with the battles before", () => {
  const { squads, won } = armyAt(mini, ladder, { faction: "amber", step: 2, seed: 0, level: "normal" });
  assert.equal(won, 2);
  assert.deepEqual(
    squads.map(({ unit, experience }) => [unit, experience]),
    [
      ["welder", 28],
      ["slinger", 14],
      ["slinger", 0],
    ],
  );
});

test("a battle is decided, and the same seed gives the same one", () => {
  const options = { faction: "amber", step: 0, seed: 1, level: "easy", player: "easy" };
  const { slowest: _, ...one } = playStep(mini, ladder, options);
  const { slowest: __, ...other } = playStep(mini, ladder, options);
  assert.deepEqual(one, other);
  assert.match(ladderText([{ ...one, slowest: 1 }, null]), /1 battles not played/);
});

test("every faction of the arena has the same roles in three ranks", async () => {
  const arena = await readPack(join(storiesRoot, "arena"));
  const [tournament] = arena.ladders;
  for (const [faction, army] of Object.entries(tournament.armies)) {
    assert.equal(army.length, 5, faction);
    for (const id of army) {
      const ranks = [id, `${id}.2`, `${id}.3`].map((unit) => arena.units.find((one) => one.id === unit));
      assert.ok(ranks.every(Boolean), id);
      assert.ok(ranks[0].health < ranks[1].health && ranks[1].health < ranks[2].health, id);
    }
  }
});
