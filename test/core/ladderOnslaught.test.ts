// The onslaught (GAME_DESIGN §6). Of `mini`: a welder costs 8 credits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, worthOf } from "../../src/core/ladder.ts";
import {
  type OnslaughtResult,
  onslaughtBattle,
  onslaughtResult,
  placeIn,
  readOnslaught,
  wavesOf,
  withResult,
} from "../../src/core/ladderOnslaught.ts";
import { sumOf } from "../../src/core/world/economy.ts";
import type { LadderDef, StoryPack } from "../../src/story/types.ts";
import story from "../fixtures/stories/mini/story.ts";

const mini: StoryPack = {
  ...story,
  units: (story as StoryPack).units.map((unit) => ({ ...unit, cost: { credits: unit.cost?.credits ?? 6 } })),
};
const def: LadderDef = {
  ...(findLadder(mini, "roster") as LadderDef),
  custom: { id: "own-army", budget: { credits: 30 }, squads: [{ role: 0, rank: 1 }] },
  bosses: { amber: "foreman", violet: "foreman" },
  onslaught: {
    ...{ waves: 4, every: 3, rest: 5, first: { credits: 8 }, more: { credits: 6 }, boss: 2 },
    places: ["hangar", "arcade"],
  },
};
const choice = { own: "amber", army: [{ role: 0, rank: 1 }] };
const result: OnslaughtResult = { wave: 3, routed: 5, won: false };

test("the same number brings the same waves, and each may cost more than the one before", () => {
  const waves = wavesOf(mini, def, "amber", 7);
  assert.deepEqual(wavesOf(mini, def, "amber", 7), waves);
  assert.equal(waves.length, 4);
  for (const [index, { faction, squads }] of waves.entries()) {
    assert.equal(faction, "violet");
    const led = index % 2 === 1;
    assert.equal(
      squads.some(({ unit }) => unit === "foreman"),
      led,
    );
    const paid = squads.filter(({ unit }) => unit !== "foreman").map(({ unit }) => worthOf(mini, unit));
    assert.ok(paid.length > 0);
    assert.ok((sumOf(...paid).credits ?? 0) <= 8 + 6 * index);
  }
  const ids = waves.flatMap(({ squads }) => squads.map(({ id }) => id));
  assert.equal(new Set(ids).size, ids.length);
});

test("the first wave stands on the board, the others are still to come", () => {
  const { battle, controllers } = onslaughtBattle(mini, def, choice, 7);
  assert.ok(battle?.waves);
  assert.equal(battle.waves.all, 4);
  assert.equal(battle.waves.coming.length, 3);
  assert.deepEqual(controllers, { amber: "human", violet: "ai" });
  assert.ok(["hangar", "arcade"].includes(placeIn(def, 7)));
  assert.deepEqual(onslaughtResult(battle), { wave: 1, routed: 0, won: false });
});

test("the device keeps the best result of each faction", () => {
  const records = withResult({}, "amber", result);
  assert.equal(withResult(records, "amber", { ...result, routed: 4 }), records);
  assert.equal(withResult(records, "amber", { ...result, wave: 2, routed: 9 }), records);
  assert.deepEqual(withResult(records, "amber", { ...result, wave: 4 }).amber?.wave, 4);
  assert.deepEqual(Object.keys(withResult(records, "violet", result)), ["amber", "violet"]);
});

test("a broken setting begins anew, a good one stays", () => {
  const fresh = readOnslaught(mini, def, null);
  assert.deepEqual(fresh, { choice, records: {} });
  const stored = { own: "violet", army: [{ role: 1, rank: 1 }], records: { violet: result } };
  assert.deepEqual(readOnslaught(mini, def, JSON.parse(JSON.stringify(stored))), {
    choice: { own: "violet", army: [{ role: 1, rank: 1 }] },
    records: { violet: result },
  });
  const odd = {
    own: "nobody",
    army: [{ role: 9 }],
    records: { nobody: result, amber: { wave: "3" }, violet: null },
  };
  assert.deepEqual(readOnslaught(mini, def, odd), fresh);
  assert.deepEqual(readOnslaught(mini, def, { records: 5 }), fresh);
});
