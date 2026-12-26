// Wagers of a ladder (GAME_DESIGN §6): stake something on what else a battle shall have in it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBattle, findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import type { Achieved } from "../../src/core/ladderBadges.ts";
import { ladderBattle } from "../../src/core/ladderBattle.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import { settleWager, stake, wagersOf } from "../../src/core/ladderWager.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const roster = findLadder(mini, "roster") as LadderDef;
const def: LadderDef = {
  ...roster,
  wagers: {
    ...{ from: 2, offers: 2, stake: { credits: 4 } },
    goals: [
      { id: "quick", goal: { of: "fast", rounds: 5, foes: 1 }, prize: { credits: 9 } },
      { id: "crowd", goal: { of: "routed", count: 9 }, prize: { credits: 90 } },
      { id: "chief", goal: { of: "leader" }, prize: { credits: 9 } },
      { id: "clean", goal: { of: "unhurt", foes: 1 }, prize: { credits: 12 } },
    ],
  },
};
const army = (change: Partial<LadderState> = {}): LadderState => ({
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 3 }),
  squads: [{ id: "a1", unit: "welder", experience: 0 }],
  won: 1,
  ...change,
});
const ids = (state: LadderState) => wagersOf(mini, def, state).map(({ id }) => id);

test("only what can be done in this battle is on offer, and not before its time", () => {
  assert.deepEqual([...ids(army())].sort(), ["clean", "quick"]);
  assert.deepEqual(ids(army()), ids(army()));
  assert.deepEqual(ids(army({ won: 0 })), []);
  assert.deepEqual(ids(army({ won: 3 })), []);
  assert.deepEqual(ids(army({ squads: [] })), []);
});

test("a stake is paid at once, and comes back if it is withdrawn or changed", () => {
  const on = stake(mini, def, army(), "quick");
  assert.deepEqual([on.wager, on.purse], ["quick", { credits: 26 }]);
  const other = stake(mini, def, on, "clean");
  assert.deepEqual([other.wager, other.purse], ["clean", { credits: 26 }]);
  const off = stake(mini, def, other, null);
  assert.deepEqual([off.wager, off.purse], [undefined, { credits: 30 }]);
  assert.throws(() => stake(mini, def, army(), "crowd"));
  assert.throws(() => stake(mini, def, army({ purse: { credits: 3 } }), "quick"));
});

test("whoever has done it gets the prize, also after a defeat, and then it is over", () => {
  const before = stake(mini, def, army(), "quick");
  const { battle } = ladderBattle(mini, def, before);
  assert.ok(battle);
  const after = afterBattle(mini, def, before, { ...battle, winner: "defender" });
  assert.equal(after.state.wager, undefined);
  const done = { won: true, rounds: 4, foes: 1 } as Achieved;
  const won = settleWager(def, before, after, done);
  assert.equal(won.state.purse.credits, 26 + 5 + 9);
  assert.deepEqual(won.report.wager, { id: "quick", won: true });
  const lost = settleWager(def, before, after, { ...done, rounds: 6 });
  assert.equal(lost.state.purse.credits, 26 + 5);
  assert.deepEqual(lost.report.wager, { id: "quick", won: false });
  assert.equal(settleWager(def, army(), after, done), after);
});

test("from storage it goes on, and what nobody offers any more is paid back", () => {
  const on = stake(mini, def, army(), "quick");
  const stored = JSON.parse(JSON.stringify(on));
  assert.deepEqual(readLadder(mini, def, stored), on);
  const gone = readLadder(mini, def, { ...stored, wager: "crowd" });
  assert.deepEqual([gone?.wager, gone?.purse], [undefined, { credits: 30 }]);
});
