import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { armyAt, HABITS, ladderJobs, ladderText, playStep } from "../../scripts/lib/ladder-sim.mjs";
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
    // The purse of the beginning is enough for the whole army, and nobody has the parts to rise
    [
      ["welder", 28],
      ["welder", 28],
      ["welder", 28],
    ],
  );
});

test("whatever goes first, the purse is spent within the rules", async () => {
  const { ladders, ...arena } = await readPack(join(storiesRoot, "arena"));
  const [tournament] = ladders;
  const step = tournament.steps.length - 1;
  const army = (options) =>
    armyAt(arena, tournament, { faction: "orcs", step, seed: 1, level: "normal", ...options });
  for (const habit of HABITS) {
    const { squads, purse } = army({ habit });
    assert.ok(squads.length <= tournament.limit, habit);
    assert.ok(purse.gems >= 0, habit);
  }
  assert.equal(army({ habit: "many" }).squads.length, tournament.limit);
  const mighty = army({ talent: "brawn" }).squads.filter(({ unit }) => /\.[23]/.test(unit));
  assert.ok(mighty.length > 0 && mighty.every(({ unit }) => unit.includes(".brawn")));
  const giants = army({ veteran: true, habit: "many", merging: true });
  assert.ok(giants.squads.some(({ unit }) => unit.startsWith("orcs.troll.3")));
  assert.ok(army({ dare: 1 }).purse.gems > army({}).purse.gems);
});

test("in a division the army of the whole ladder goes on and trains", async () => {
  const { ladders, ...arena } = await readPack(join(storiesRoot, "arena"));
  const [tournament] = ladders;
  const last = tournament.division.steps.length - 1;
  assert.equal(ladderJobs(tournament, { division: 1, games: 1, seed: 1 }).length, (last + 1) * 6);
  const options = { faction: "orcs", step: last, seed: 1, level: "normal", division: 2 };
  const army = armyAt(arena, tournament, options);
  assert.deepEqual([army.division, army.won], [2, last]);
  const levels = army.squads.map(({ level = 0 }) => level);
  assert.ok(Math.max(...levels) > 0 && Math.max(...levels) <= tournament.levels.most);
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
    assert.equal(army.length, 9, faction);
    for (const id of army) {
      const ranks = [id, `${id}.2`, `${id}.3`].map((unit) => arena.units.find((one) => one.id === unit));
      assert.ok(ranks.every(Boolean), id);
      assert.ok(ranks[0].health < ranks[1].health && ranks[1].health < ranks[2].health, id);
    }
  }
});

test("on the third rank everybody has a third talent that fits what they can do", async () => {
  const arena = await readPack(join(storiesRoot, "arena"));
  const unit = (id) => arena.units.find((one) => one.id === id);
  const options = (id) => unit(id).evolves.to.map((form) => unit(form).talent);
  assert.deepEqual(options("humans.guard.2"), ["bulwark", "haste", "mastery"]);
  // One further, and sooner again
  assert.deepEqual(unit("humans.guard.3.mastery").abilities, [{ use: "push", range: 1, distance: 3 }]);
  assert.deepEqual(unit("darkelves.obsidian.3.mastery").abilities, [
    { use: "pull", range: 3, distance: 3, reload: 1 },
  ]);
  // Whoever chose might before learns now what the others know
  assert.deepEqual(options("humans.priest.2.brawn"), ["bulwark", "haste", "arts"]);
  assert.deepEqual(unit("humans.priest.3.brawn.mastery").abilities, unit("humans.priest.2").abilities);
  assert.deepEqual(options("humans.crossbow.2"), ["bulwark", "haste", "farsight"]);
  assert.equal(unit("humans.crossbow.3.mastery").range, unit("humans.crossbow").range + 1);
  assert.deepEqual(options("orcs.berserker.2.brawn"), ["bulwark", "haste", "frenzy"]);
  assert.ok(unit("orcs.berserker.3.brawn.mastery").attack > unit("orcs.berserker.3.brawn").attack);
  // Enemies are the same as before
  for (const { evolves } of arena.units) assert.ok(!evolves?.to[0].includes("mastery"));
});
