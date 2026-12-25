import assert from "node:assert/strict";
import { test } from "node:test";
import type { BattleState } from "../../src/core/battle/state.ts";
import {
  afterBattle,
  findLadder,
  foeOf,
  foesOf,
  type LadderState,
  ladderBattle,
  readLadder,
  recruit,
  recruitsOf,
  rosterOf,
  startLadder,
  stepOf,
} from "../../src/core/ladder.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def = findLadder(mini, "roster") as LadderDef;
const fresh = startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 });
const begun = recruit(def, fresh, "welder", 0);

/** The battle as if it had been fought: `fallen` by id. */
function decided(state: LadderState, winner: "attacker" | "defender", fallen: readonly string[] = []) {
  const { battle } = ladderBattle(mini, def, state);
  assert.ok(battle);
  const squads = battle.squads.map((squad) => (fallen.includes(squad.id) ? { ...squad, health: 0 } : squad));
  return afterBattle(mini, def, state, { ...battle, winner, squads } as BattleState);
}

test("one squad joins before each battle, and only what is offered", () => {
  assert.deepEqual(recruitsOf(def, fresh, 0), ["welder"]);
  assert.throws(() => recruit(def, fresh, "slinger", 0), /cannot join/);
  assert.deepEqual(recruitsOf(def, begun, 0), []);
  assert.deepEqual(recruitsOf(def, decided(begun, "attacker").state, 0), ["welder", "slinger"]);
  assert.deepEqual(recruitsOf(def, decided(begun, "defender").state, 0), []);
});

test("a battle has the army on the left, the enemies on the right and everyone in full health", () => {
  const { battle, controllers } = ladderBattle(mini, def, begun);
  assert.deepEqual(controllers, { amber: "human", violet: "ai" });
  assert.deepEqual(battle?.sides, { attacker: "amber", defender: "violet" });
  assert.deepEqual(
    battle?.squads.map(({ id, unit, health, side }) => [id, unit, health, side]),
    [
      ["a1", "welder", 20, "attacker"],
      ["d1", "medic", 12, "defender"],
    ],
  );
});

test("nobody stands where an obstacle is", () => {
  const [map] = mini.maps;
  assert.ok(map);
  const everywhere = [0, 1, 2, 3, 4].map((row) => ({ obstacle: "slab", column: 1, row }));
  const rules = {
    ...mini,
    maps: [{ ...map, rows: map.rows.map(() => "d0 d0 d0 d0 d0"), obstacles: everywhere }],
  };
  const { battle } = ladderBattle(rules, def, begun);
  assert.equal(battle?.squads.length, 2);
  for (const { hex } of battle?.squads ?? []) assert.ok(!battle?.obstacles[`${hex.q},${hex.r}`]);
});

test("after a victory those who are still standing learn, and rise by themselves", () => {
  const one = decided(begun, "attacker");
  assert.deepEqual(one.state.squads, [{ id: "a1", unit: "welder", experience: 20 }]);
  assert.deepEqual([one.state.won, one.state.fought], [1, 1]);
  const two = decided(recruit(def, one.state, "slinger", 0), "attacker");
  assert.deepEqual(two.report, {
    won: true,
    squads: [
      { id: "a1", unit: "welder", learned: 20, rose: "launcher" },
      { id: "a2", unit: "slinger", learned: 0, rose: null },
    ],
  });
  // 40 were there, 30 were needed
  assert.deepEqual(two.state.squads[0], { id: "a1", unit: "launcher", experience: 10 });
});

test("whoever fell comes back without having learned", () => {
  const one = recruit(def, decided(begun, "attacker").state, "welder", 0);
  const { state } = decided(one, "attacker", ["a1"]);
  assert.deepEqual(
    state.squads.map(({ experience }) => experience),
    [20, 20],
  );
});

test("after a defeat everyone learns a little, and the same battle comes again", () => {
  const { state, report } = decided(begun, "defender", ["a1"]);
  assert.equal(report.won, false);
  assert.deepEqual([state.won, state.fought, state.squads[0]?.experience], [0, 1, 5]);
  assert.equal(stepOf(def, state), def.steps[0]);
  assert.notDeepEqual(ladderBattle(mini, def, state).random, ladderBattle(mini, def, begun).random);
});

test("after the last battle there is nothing left to do", () => {
  const done = { ...begun, won: def.steps.length };
  assert.equal(stepOf(def, done), null);
  assert.deepEqual(recruitsOf(def, done, 0), []);
});

test("the enemy is never the own faction, and all others get their turn", () => {
  const armies = { amber: ["welder"], violet: ["medic"], strays: ["fencer"] };
  const three = { ...def, armies, steps: [...def.steps, ...def.steps] };
  const foes = [0, 1, 2, 3].map((won) => foeOf(three, { ...begun, won }));
  assert.deepEqual([...new Set(foes)].sort(), ["strays", "violet"]);
  assert.deepEqual(foes.slice(0, 2), foes.slice(2));
});

test("enemies come in the rank the step asks for", () => {
  const steps = [{ map: "hangar", joins: [0], foes: [{ role: 0, rank: 2 }] }];
  const violet = { ...def, steps, armies: { amber: ["medic"], violet: ["welder"] } };
  assert.deepEqual(foesOf(mini, violet, { ...fresh, faction: "amber" }), ["launcher"]);
});

test("what is read from storage has to fit the story", () => {
  assert.deepEqual(readLadder(mini, def, JSON.parse(JSON.stringify(begun))), begun);
  const wrong = [
    null,
    "text",
    {},
    { ...begun, ladder: "other" },
    { ...begun, faction: "strays" },
    { ...begun, difficulty: "none" },
    { ...begun, seed: -1 },
    { ...begun, won: 9 },
    { ...begun, won: 0.5 },
    { ...begun, won: 2 },
    { ...begun, squads: [...begun.squads, ...begun.squads] },
    { ...begun, squads: [{ id: "a1", unit: "ghost", experience: 0 }] },
    { ...begun, squads: [{ id: "a1", unit: "welder", experience: "7" }] },
    { ...begun, squads: [null] },
  ];
  for (const stored of wrong) assert.equal(readLadder(mini, def, stored), null, JSON.stringify(stored));
});

test("victories unlock further units, from a certain battle on", () => {
  const unlocks = [
    { role: 2, wins: 5, from: 1 },
    { role: 3, wins: 1, from: 2 },
  ];
  const more = {
    ...def,
    unlocks,
    armies: { ...def.armies, amber: ["welder", "slinger", "medic", "fencer"] },
  };
  assert.deepEqual(recruitsOf(more, fresh, 0), ["welder"]);
  // Unlocked, but too early in this game
  assert.deepEqual(recruitsOf(more, fresh, 4), ["welder"]);
  assert.deepEqual(recruitsOf(more, fresh, 5), ["welder", "medic"]);
  const next = decided(begun, "attacker").state;
  assert.deepEqual(recruitsOf(more, next, 1), ["welder", "slinger", "fencer"]);
  assert.throws(() => recruit(more, next, "medic", 1), /cannot join/);
  assert.equal(recruit(more, next, "fencer", 1).squads.at(-1)?.unit, "fencer");
  assert.deepEqual(rosterOf(more, "amber", 1), {
    open: ["welder", "slinger", "fencer"],
    locked: [{ unit: "medic", wins: 5 }],
  });
});
