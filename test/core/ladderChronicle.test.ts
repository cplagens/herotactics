// What earlier armies of a ladder have achieved (GAME_DESIGN §6). The ladder of `mini` has three battles.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import {
  farthestOf,
  type PastArmy,
  readChronicle,
  victoriesOf,
  writeDown,
} from "../../src/core/ladderChronicle.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def = findLadder(mini, "roster") as LadderDef;
const deeds = (damage: number) => ({ battles: 1, damage, routed: 0, leaders: 0 });
const army = (faction: string, won: number, damages: readonly number[] = []): LadderState => ({
  ...startLadder(def, { faction, difficulty: "normal", seed: 1 }),
  won,
  squads: damages.map((damage, index) => ({
    ...{ id: `a${index + 1}`, unit: "welder", experience: 0, name: index },
    ...(damage > 0 && { deeds: deeds(damage) }),
  })),
});

test("an army leaves its place and its three best squads", () => {
  const [past] = writeDown(def, [], army("amber", 2, [5, 0, 30, 12, 8]), 100);
  assert.deepEqual(past, {
    ...{ faction: "amber", difficulty: "normal", division: 0, won: 2, day: 100 },
    heroes: [30, 12, 8].map((damage, index) => ({
      ...{ unit: "welder", name: [2, 3, 4][index] },
      deeds: deeds(damage),
    })),
  });
  assert.deepEqual(writeDown(def, [], army("amber", 0, [5]), 100), []);
});

test("the farthest first, and divisions come after the whole series", () => {
  const steps = def.steps.length;
  assert.equal(victoriesOf(def, { division: 0, won: 2 }), 2);
  assert.equal(victoriesOf(def, { division: 1, won: 0 }), steps);
  let chronicle = writeDown(def, [], army("amber", 1), 1);
  chronicle = writeDown(def, chronicle, { ...army("violet", 0), division: 1 }, 2);
  chronicle = writeDown(def, chronicle, army("amber", 2), 3);
  chronicle = writeDown(def, chronicle, army("amber", 2), 4);
  assert.deepEqual(
    chronicle.map(({ day }) => day),
    [2, 4, 3, 1],
  );
  assert.equal(farthestOf(chronicle, "amber")?.day, 4);
  assert.equal(farthestOf([], "amber"), null);
});

test("it does not grow forever, but the only army of a faction stays", () => {
  let chronicle = writeDown(def, [], army("violet", 1), 0);
  for (let day = 1; day <= 40; day++) chronicle = writeDown(def, chronicle, army("amber", 2), day);
  assert.equal(chronicle.length, 24);
  assert.equal(farthestOf(chronicle, "violet")?.day, 0);
  assert.equal(farthestOf(chronicle, "amber")?.day, 40);
});

test("from storage: what does not fit is left out, the rest stays", () => {
  const good = writeDown(def, [], army("amber", 2, [5]), 100) as readonly [PastArmy];
  assert.deepEqual(readChronicle(mini, def, JSON.parse(JSON.stringify(good))), good);
  const [one] = good;
  const bad = [null, 7, { ...one, faction: "nobody" }, { ...one, won: -1 }, { ...one, heroes: "all" }];
  assert.deepEqual(readChronicle(mini, def, [...bad, one]), good);
  const strangers = { ...one, heroes: [{ unit: "ghost", deeds: deeds(1) }, null, ...one.heroes] };
  assert.deepEqual(readChronicle(mini, def, [strangers]), good);
  assert.deepEqual(readChronicle(mini, def, "x"), []);
});
