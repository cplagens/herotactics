// An army of one's own for a free battle (GAME_DESIGN §6). Of `mini`: a welder costs 8 credits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, worthOf } from "../../src/core/ladder.ts";
import { armyWorth, drawArmy, fits, leftOf } from "../../src/core/ladderCustom.ts";
import { type FreeChoice, freeBattle, readFreeChoice } from "../../src/core/ladderFree.ts";
import { createRng, seedRng } from "../../src/core/rng.ts";
import { unitDef } from "../../src/core/rules.ts";
import type { LadderDef, StoryPack } from "../../src/story/types.ts";
import story from "../fixtures/stories/mini/story.ts";

// With a price for everybody, or an army could be endless
const mini: StoryPack = {
  ...story,
  units: (story as StoryPack).units.map((unit) => ({ ...unit, cost: { credits: unit.cost?.credits ?? 6 } })),
};
const def: LadderDef = {
  ...(findLadder(mini, "roster") as LadderDef),
  custom: { id: "own-army", budget: { credits: 30 }, squads: [{ role: 0, rank: 1 }] },
};
const role = (one: number, rank = 1) => ({ role: one, rank });
const choice: FreeChoice = {
  ...{ own: "amber", other: "violet", place: "hangar", size: "own-army", opponent: "normal" },
  army: [role(0, 2), role(1)],
};

test("a rank costs everything that leads to it", () => {
  const [rise] = unitDef(mini, "welder").evolves?.to ?? [];
  assert.ok(rise);
  const second = unitDef(mini, rise).cost?.credits ?? 0;
  assert.deepEqual(worthOf(mini, rise), { credits: 8 + second });
  assert.deepEqual(armyWorth(mini, def, "amber", [role(0, 2), role(0)]), { credits: 16 + second });
  assert.deepEqual(leftOf(mini, def, "amber", [role(0)]), { credits: 22 });
});

test("limit, budget and known ranks hold", () => {
  assert.ok(fits(mini, def, "amber", [role(0), role(0), role(1)]));
  assert.ok(!fits(mini, def, "amber", [role(0), role(0), role(1), role(1)]));
  assert.ok(!fits(mini, def, "amber", [role(0, 9)]));
  assert.ok(!fits(mini, def, "amber", [role(7)]));
  assert.ok(
    !fits(mini, { ...def, custom: { id: "x", budget: { credits: 7 }, squads: [] } }, "amber", [role(0)]),
  );
});

test("a drawn army keeps to them as well, and leaves nothing it could still pay for", () => {
  for (let seed = 0; seed < 20; seed++) {
    const army = drawArmy(mini, def, "violet", createRng(seedRng(seed, "army")));
    assert.ok(army.length > 0 && fits(mini, def, "violet", army));
    for (const more of [0, 1]) assert.ok(!fits(mini, def, "violet", [...army, role(more)]));
  }
});

test("the enemies come with the same roles, or with a surprise", () => {
  const units = (wish: FreeChoice, side: string, seed = 1) =>
    freeBattle(mini, def, wish, seed)
      .battle?.squads.filter((one) => one.side === side)
      .map(({ unit }) => unit);
  assert.deepEqual(units(choice, "attacker"), ["launcher", "slinger"]);
  // Medics have no second rank
  assert.deepEqual(units(choice, "defender"), ["medic", "slinger"]);
  const drawn = [1, 2, 3, 4, 5, 6].map((seed) =>
    units({ ...choice, drawn: true }, "defender", seed)?.join(" "),
  );
  assert.ok(new Set(drawn).size > 1);
  assert.deepEqual(units({ ...choice, drawn: true }, "attacker"), units(choice, "attacker"));
});

test("what is remembered comes back, and what does not fit any more begins anew", () => {
  assert.deepEqual(readFreeChoice(mini, def, choice), choice);
  const usual = readFreeChoice(mini, def, { ...choice, army: [role(5)] });
  assert.deepEqual(usual.army, [role(0)]);
  assert.equal(
    readFreeChoice(mini, { ...def, custom: undefined } as unknown as LadderDef, choice).size,
    "pair",
  );
});
