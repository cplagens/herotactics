import assert from "node:assert/strict";
import { test } from "node:test";
import { hexKey } from "../../../src/core/hex.ts";
import { createRng, seedRng } from "../../../src/core/rng.ts";
import { readSave, toSave } from "../../../src/core/save.ts";
import type { GameState } from "../../../src/core/state.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import { drawWorld, FAIR } from "../../../src/core/world/draw.ts";
import { worldGame } from "../../../src/core/world/fromStory.ts";
import { heroReach } from "../../../src/core/world/move.ts";
import { noise, ranked } from "../../../src/core/world/noise.ts";
import { explore } from "../../../src/core/world/sight.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { worldOf } from "../../fixtures/world.ts";

const recipe = mini.recipes[0] as (typeof mini.recipes)[number];
const gameOn = (map: number, seed = 1): GameState =>
  worldGame(mini, recipe.id, {
    controllers: { amber: "human", violet: "ai" },
    difficulty: { battle: "normal", world: "normal" },
    seed,
    map,
  });

test("the same seed draws the same map, another one a different map", () => {
  assert.deepEqual(drawWorld(mini, recipe, 5), drawWorld(mini, recipe, 5));
  assert.notDeepEqual(drawWorld(mini, recipe, 5).rows, drawWorld(mini, recipe, 6).rows);
  assert.deepEqual(worldOf(gameOn(5, 1)).drawn, worldOf(gameOn(5, 2)).drawn);
});

test("everyone can get everywhere, and what is near is as many days away for each", () => {
  for (let seed = 0; seed < 20; seed++) {
    const state = gameOn(seed);
    // As if all of the map was known
    const all = worldOf(state).cities.map(({ faction }) => faction);
    const world = {
      ...worldOf(state),
      explored: Object.fromEntries(all.map((one) => [one, Object.values(everyKey(state))])),
    };
    const ways = world.heroes.map((hero) => {
      const reach = heroReach(mini, explore(mini, world, hero.faction), hero);
      const march = hero.moves;
      const days = world.outposts.map(({ hex }) => {
        const cost = reach.get(hexKey(hex))?.cost;
        assert.ok(cost !== undefined, `seed ${seed}: no way to an outpost`);
        return (cost * 100) / march;
      });
      return Math.min(...days);
    });
    for (const way of ways) assert.ok(way >= 40 && way <= 161, `seed ${seed}: ${way}`);
  }
});

test("a game on a drawn map is saved with it, and nobody sees more of it than of any other", () => {
  const state = gameOn(7);
  const read = readSave(mini, JSON.parse(JSON.stringify(toSave(mini, state, null))));
  assert.ok(read.ok);
  assert.deepEqual(read.save.state, state);
  const { drawn } = worldOf(viewFor(mini, state, "violet"));
  assert.deepEqual(Object.keys(drawn ?? {}).sort(), ["grounds", "id", "legend", "rows", "starts"]);
});

test("noise stays in its range and has slopes instead of jumps, ranks put it in order", () => {
  const values = noise(createRng(seedRng(1, "test")), 20, 10, 5);
  assert.equal(values.length, 200);
  assert.ok(values.every((value) => Number.isInteger(value) && value >= 0 && value < 1000));
  const jumps = values.map((value, index) =>
    index % 20 === 0 ? 0 : Math.abs(value - (values[index - 1] ?? 0)),
  );
  assert.ok(Math.max(...jumps) <= 200);
  assert.deepEqual(ranked([30, 10, 20, 10]), [3, 0, 2, 1]);
  assert.ok(FAIR > 0);
});

const everyKey = (state: GameState) => {
  const { rows = [] } = worldOf(state).drawn ?? {};
  return rows.flatMap((row, r) =>
    row.split(" ").map((_, column) => `${column - Math.floor(r / 2)},${r}` as const),
  );
};
