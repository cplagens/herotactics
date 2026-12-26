// The battle of the day (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BattleState } from "../../src/core/battle/state.ts";
import {
  addResult,
  type DailyResult,
  dailyBattle,
  dailyChoice,
  readRecord,
  recordOn,
  resultOf,
  starsOf,
} from "../../src/core/ladderDaily.ts";
import { freePlaces } from "../../src/core/ladderFree.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def: LadderDef = mini.ladders[0] ?? assert.fail();
const TODAY = 20_448;
const good: DailyResult = { won: true, rounds: 6, left: 4, all: 6, health: 55 };
const lost: DailyResult = { won: false, rounds: 5, left: 0, all: 6, health: 0 };
const none = readRecord(null);

test("the same day brings the same battle everywhere, another day another one", () => {
  assert.deepEqual(dailyBattle(mini, def, TODAY), dailyBattle(mini, def, TODAY));
  const days = Array.from({ length: 30 }, (_, index) => dailyChoice(mini, def, TODAY + index));
  for (const { own, other, place, size } of days) {
    assert.notEqual(own, other);
    assert.ok(freePlaces(def).includes(place));
    assert.ok(def.free?.some(({ id }) => id === size));
  }
  assert.ok(new Set(days.map((day) => JSON.stringify(day))).size > 1);
});

test("stars: for the victory, for those who still stand, and for their health", () => {
  assert.equal(starsOf(lost), 0);
  assert.equal(starsOf({ ...good, left: 2, health: 20 }), 1);
  assert.equal(starsOf({ ...good, left: 3, health: 49 }), 2);
  assert.equal(starsOf(good), 3);
});

test("the result counts only the own side", () => {
  const { battle } = dailyBattle(mini, def, TODAY);
  assert.ok(battle);
  const [first] = battle.squads.filter(({ side }) => side === "attacker");
  const squads = battle.squads.map((one) => ({ ...one, health: one === first ? one.health : 0 }));
  const over: BattleState = { ...battle, squads, winner: "attacker", round: 4 };
  const { won, rounds, left, all, health } = resultOf(mini, over, "attacker");
  assert.deepEqual([won, rounds, left], [true, 4, 1]);
  assert.ok(all > 1 && health > 0 && health < 100);
  assert.equal(resultOf(mini, over, "defender").won, false);
});

test("the best of the day stays, and every try is counted", () => {
  let record = addResult(none, TODAY, lost);
  assert.deepEqual([record.best, record.tries, record.streak], [lost, 1, 0]);
  record = addResult(record, TODAY, good);
  record = addResult(record, TODAY, { ...good, health: 40 });
  assert.deepEqual([record.best, record.tries, record.streak], [good, 3, 1]);
  const faster = { ...good, rounds: 5 };
  assert.deepEqual(addResult(record, TODAY, faster).best, faster);
});

test("a streak grows by one a day, and a missed day ends it", () => {
  const today = addResult(none, TODAY, good);
  const tomorrow = recordOn(today, TODAY + 1);
  assert.deepEqual([tomorrow.best, tomorrow.tries, tomorrow.streak], [null, 0, 1]);
  assert.equal(addResult(today, TODAY + 1, good).streak, 2);
  assert.equal(addResult(addResult(today, TODAY + 1, lost), TODAY + 1, good).streak, 2);
  assert.equal(recordOn(today, TODAY + 2).streak, 0);
  assert.equal(addResult(today, TODAY + 2, good).streak, 1);
});

test("what the device has kept is read again, anything else begins anew", () => {
  const record = addResult(none, TODAY, good);
  assert.deepEqual(readRecord(JSON.parse(JSON.stringify(record))), record);
  for (const broken of [7, "x", { day: 1 }, { ...record, streak: -1 }, { ...record, best: { won: 1 } }])
    assert.deepEqual(readRecord(broken), none);
});
