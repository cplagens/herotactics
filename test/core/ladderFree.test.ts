// Free battles (GAME_DESIGN §6). Of `mini`: "pair" is a welder (or medic) and a slinger for each side.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder } from "../../src/core/ladder.ts";
import {
  type FreeChoice,
  freeBattle,
  freeLaws,
  freePlaces,
  readFreeChoice,
} from "../../src/core/ladderFree.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def = findLadder(mini, "roster") as LadderDef;
const choice: FreeChoice = { own: "violet", other: "amber", place: "hangar", size: "pair", opponent: "hard" };

test("both sides come with the same roles, each with its own units", () => {
  const { battle, controllers, difficulty } = freeBattle(mini, def, choice, 1);
  const units = (side: string) => battle?.squads.filter((one) => one.side === side).map(({ unit }) => unit);
  assert.deepEqual(units("attacker"), ["medic", "slinger"]);
  assert.deepEqual(units("defender"), ["welder", "slinger"]);
  assert.deepEqual(controllers, { violet: "human", amber: "ai" });
  assert.equal(difficulty.battle, "hard");
});

test("a second person can lead the other side, and leaders come where the size says so", () => {
  const bosses = { amber: "hulk", violet: "launcher" };
  const [first] = def.free ?? [];
  assert.ok(first);
  const led: LadderDef = { ...def, bosses, free: [{ ...first, boss: true }] };
  const { battle, controllers } = freeBattle(mini, led, { ...choice, opponent: "human" }, 1);
  assert.deepEqual(controllers, { violet: "human", amber: "human" });
  assert.deepEqual(
    battle?.squads.filter(({ unit }) => unit === "hulk" || unit === "launcher").map(({ side }) => side),
    ["attacker", "defender"],
  );
});

test("the seed decides the luck of the battle", () => {
  assert.deepEqual(freeBattle(mini, def, choice, 7), freeBattle(mini, def, choice, 7));
  assert.notDeepEqual(freeBattle(mini, def, choice, 7).random, freeBattle(mini, def, choice, 8).random);
});

test("each place of the ladder can be chosen, once", () => {
  assert.deepEqual(freePlaces(def), ["hangar", "arcade"]);
});

test("laws that only bring something to win are left out, because nothing can be won", () => {
  const safes = [{ obstacle: "safe", count: [1, 1], columns: [4, 5] }] as const;
  const laws: LadderDef["laws"] = [
    { id: "riches", features: safes },
    { id: "guarded-riches", features: safes, shield: 2 },
    { id: "slabs", features: [{ ...safes[0], obstacle: "slab" }] },
  ];
  assert.deepEqual(
    freeLaws(mini, { ...def, laws }).map(({ id }) => id),
    ["guarded-riches", "slabs"],
  );
  assert.equal(readFreeChoice(mini, { ...def, laws }, { ...choice, law: "riches" }).law, undefined);
});

test("whatever does not fit in a remembered choice falls back to the first one", () => {
  assert.deepEqual(readFreeChoice(mini, def, choice), choice);
  const usual = { own: "amber", other: "violet", place: "hangar", size: "pair", opponent: "normal" };
  for (const broken of [null, 5, "x", {}, { own: "nobody", place: 3, opponent: "god" }])
    assert.deepEqual(readFreeChoice(mini, def, broken), usual);
  // Nobody fights against themselves
  assert.deepEqual(readFreeChoice(mini, def, { ...choice, other: "violet" }), choice);
});
