// A battle passed on to a friend (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder } from "../../src/core/ladder.ts";
import {
  type Challenge,
  canChallenge,
  challengeCode,
  readChallenge,
} from "../../src/core/ladderChallenge.ts";
import { type FreeChoice, freeBattle } from "../../src/core/ladderFree.ts";
import type { LadderDef, StoryPack } from "../../src/story/types.ts";
import { challengeFrom, challengeHash, codeFrom } from "../../src/ui/route.ts";
import story from "../fixtures/stories/mini/story.ts";

const mini: StoryPack = {
  ...story,
  units: (story as StoryPack).units.map((unit) => ({ ...unit, cost: { credits: unit.cost?.credits ?? 6 } })),
};
const def: LadderDef = {
  ...(findLadder(mini, "roster") as LadderDef),
  custom: { id: "own-army", budget: { credits: 30 }, squads: [{ role: 0, rank: 1 }] },
  laws: [{ id: "armoured", shield: 3 }],
};
const choice: FreeChoice = {
  ...{ own: "violet", other: "amber", place: "arcade", size: "pair", opponent: "hard", law: "armoured" },
};
const custom: FreeChoice = {
  ...{ own: "amber", other: "violet", place: "hangar", size: "own-army", opponent: "normal", drawn: true },
  army: [
    { role: 0, rank: 1 },
    { role: 1, rank: 1 },
  ],
};
const result = { won: true, rounds: 6, left: 1, all: 2, health: 40 };
const challenge = (one: FreeChoice): Challenge => ({ choice: one, seed: 4_000_000_000, result });

test("a friend gets exactly the same battle", () => {
  for (const one of [choice, custom]) {
    const hash = challengeHash("mini", "roster", challengeCode(mini, def, challenge(one)));
    assert.equal(challengeFrom(hash), "roster");
    const read = readChallenge(mini, def, codeFrom(hash));
    assert.ok(read);
    assert.equal(read.same, true);
    assert.deepEqual(read.result, result);
    assert.deepEqual(
      freeBattle(mini, def, read.choice, read.seed),
      freeBattle(mini, def, one, challenge(one).seed),
    );
  }
});

test("whatever this version does not know is refused, and not replaced", () => {
  const code = challengeCode(mini, def, challenge(custom));
  const parts = code.split(".");
  const changed = (index: number, value: string) => parts.with(index, value).join(".");
  const odd = [
    "",
    "x",
    "1.2.3",
    code.slice(0, 20),
    `${code}.1`,
    changed(0, "1"),
    changed(9, "gone"),
    changed(1, "nobody"),
  ];
  odd.push(changed(3, "moon"), changed(5, "human"), changed(6, "gravity"), changed(7, "0-9"), changed(7, ""));
  odd.push(changed(10, "-1"), changed(10, "4294967296"), changed(10, "1e3"), changed(11, "2"));
  odd.push(changed(12, "NaN"), changed(13, "3"), changed(15, "101"));
  for (const one of odd) assert.equal(readChallenge(mini, def, one), null, one);
  assert.equal(readChallenge(mini, { ...def, free: undefined } as unknown as LadderDef, code), null);
});

test("a device that draws the battle in another way says so", () => {
  const code = challengeCode(mini, def, challenge(choice));
  const stronger: StoryPack = {
    ...mini,
    units: mini.units.map((unit) => ({ ...unit, attack: unit.attack + 1 })),
  };
  assert.equal(readChallenge(stronger, def, code)?.same, false);
});

test("two people on one device have nothing to pass on", () => {
  assert.equal(canChallenge(choice), true);
  assert.equal(canChallenge({ ...choice, opponent: "human" }), false);
});
