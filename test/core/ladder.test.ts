import assert from "node:assert/strict";
import { test } from "node:test";
import type { BattleState } from "../../src/core/battle/state.ts";
import {
  afterBattle,
  canDismiss,
  dismiss,
  findLadder,
  type LadderState,
  nextDivision,
  recruit,
  recruitsOf,
  refundOf,
  rewardOf,
  rise,
  risesOf,
  rosterOf,
  startLadder,
  stepOf,
  train,
} from "../../src/core/ladder.ts";
import { challenge, challengesOf, foeOf, foesOf, ladderBattle } from "../../src/core/ladderBattle.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def = findLadder(mini, "roster") as LadderDef;
/** What a welder costs, in credits. */
const WELDER = 8;
const fresh = startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 });
const begun = recruit(mini, def, fresh, "welder", 0);
const rich = (state: LadderState): LadderState => ({ ...state, purse: { credits: 500, parts: 9 } });

/** The battle as if it had been fought: `fallen` by id. */
function decided(state: LadderState, winner: "attacker" | "defender", fallen: readonly string[] = []) {
  const { battle } = ladderBattle(mini, def, state);
  assert.ok(battle);
  const squads = battle.squads.map((squad) => (fallen.includes(squad.id) ? { ...squad, health: 0 } : squad));
  return afterBattle(mini, def, state, { ...battle, winner, squads } as BattleState);
}

test("whoever is offered can join as long as the purse lasts", () => {
  assert.deepEqual(recruitsOf(def, fresh, 0), ["welder"]);
  assert.throws(() => recruit(mini, def, fresh, "slinger", 0), /cannot join/);
  assert.deepEqual(begun.purse, { credits: 30 - WELDER });
  assert.throws(() => recruit(mini, def, { ...fresh, purse: {} }, "welder", 0), /Too little/);
  // A role stays on offer from its first battle on
  assert.deepEqual(recruitsOf(def, decided(begun, "attacker").state, 0), ["welder", "slinger"]);
  assert.deepEqual(recruitsOf(def, decided(begun, "defender").state, 0), ["welder"]);
});

test("the army has a limit", () => {
  let state = rich(fresh);
  for (let count = 0; count < def.limit; count++) state = recruit(mini, def, state, "welder", 0);
  assert.deepEqual(
    state.squads.map(({ id }) => id),
    ["a1", "a2", "a3"],
  );
  assert.deepEqual(recruitsOf(def, state, 0), []);
  assert.throws(() => recruit(mini, def, state, "welder", 0), /cannot join/);
});

test("whoever leaves makes room and brings back a part of everything paid for them", () => {
  const open = { ...def, refund: 50 };
  // The last one stays, or nobody might be left to fight
  assert.throws(() => dismiss(mini, open, begun, "a1"), /cannot leave/);
  let state = rich(fresh);
  for (let count = 0; count < def.limit; count++) state = recruit(mini, open, state, "welder", 0);
  assert.deepEqual([canDismiss(open, state), canDismiss(def, state)], [true, false]);
  assert.throws(() => dismiss(mini, open, state, "a4"), /cannot leave/);
  const smaller = dismiss(mini, open, state, "a2");
  assert.equal(smaller.purse.credits, Number(state.purse.credits) + WELDER / 2);
  assert.deepEqual(readLadder(mini, open, JSON.parse(JSON.stringify(smaller))), smaller);
  // The place and the number are free again, and nobody else changes theirs
  const again = recruit(mini, open, smaller, "welder", 0);
  assert.deepEqual(
    again.squads.map(({ id }) => id),
    ["a1", "a3", "a2"],
  );
  // 8 for the welder, 14 for its rank
  const launcher = { id: "a1", unit: "launcher", experience: 0 };
  assert.deepEqual(refundOf(mini, open, launcher), { credits: (WELDER + 14) / 2, parts: 0 });
});

test("a victory fills the purse, a harder one more, a defeat a little", () => {
  const { purse } = begun;
  assert.equal(purse.credits, 30 - WELDER);
  assert.deepEqual(rewardOf(def, begun, "routine"), { credits: 30 });
  assert.deepEqual(rewardOf(def, begun, "rough"), { credits: 45 });
  // Half of one enemy is nobody: here the harder battle would be no harder
  assert.deepEqual(
    challengesOf(mini, def, begun).map(({ id }) => id),
    ["routine"],
  );
  assert.throws(() => challenge(mini, def, begun, "rough"), /No challenge/);
  const won = decided(begun, "attacker");
  assert.deepEqual(won.report.earned, { credits: 30 });
  assert.deepEqual(won.state.purse, { credits: 60 - WELDER });
  const last = { ...begun, won: 2 };
  // Nobody there could come a rank higher: more gems for the same battle would be a gift
  assert.throws(() => challenge(mini, def, last, "rough"), /No challenge/);
  const rough = decided({ ...last, challenge: "rough" }, "attacker");
  assert.deepEqual(rough.state.purse, { credits: 75 + 30 - WELDER, parts: 1 });
  // The next one has to be chosen again
  assert.equal(rough.state.challenge, "routine");
  assert.deepEqual(decided(begun, "defender").state.purse, { credits: 35 - WELDER });
  assert.throws(() => challenge(mini, def, begun, "absurd"), /No challenge/);
});

test("in a harder battle some enemies are a rank higher, the lowest first", () => {
  const foes = [1, 2, 1, 1].map((rank) => ({ role: 0, rank }));
  const steps = [{ map: "hangar", joins: [0], reward: {}, foes }];
  const violet = { ...def, steps, armies: { amber: ["medic"], violet: ["welder"] } };
  assert.deepEqual(foesOf(mini, violet, begun), ["welder", "launcher", "welder", "welder"]);
  const rough = challenge(mini, violet, begun, "rough");
  assert.deepEqual(foesOf(mini, violet, rough), ["launcher", "launcher", "launcher", "welder"]);
  // These have no higher rank: they come as they are
  assert.deepEqual(foesOf(mini, def, { ...begun, won: 2, challenge: "rough" }), ["medic", "slinger"]);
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

test("after a victory those who are still standing learn, and can rise for a price", () => {
  const one = decided(begun, "attacker");
  assert.deepEqual(one.state.squads, [{ id: "a1", unit: "welder", experience: 20 }]);
  assert.deepEqual([one.state.won, one.state.fought], [1, 1]);
  const two = decided(recruit(mini, def, one.state, "slinger", 0), "attacker");
  assert.deepEqual(two.report.squads, [
    { id: "a1", unit: "welder", learned: 20, ready: true },
    { id: "a2", unit: "slinger", learned: 0, ready: false },
  ]);
  const [welder, slinger] = two.state.squads;
  assert.ok(welder && slinger);
  assert.deepEqual([risesOf(mini, welder), risesOf(mini, slinger)], [["launcher"], []]);
  assert.throws(() => rise(mini, { ...two.state, purse: { credits: 14 } }, "a1", "launcher"), /Too little/);
  assert.throws(() => rise(mini, rich(two.state), "a1", "medic"), /cannot become/);
  assert.throws(() => rise(mini, rich(two.state), "a2", "launcher"), /cannot become/);
  const risen = rise(mini, rich(two.state), "a1", "launcher");
  // 40 were there, 30 were needed
  assert.deepEqual(risen.squads, [{ id: "a1", unit: "launcher", experience: 10 }, slinger]);
  assert.deepEqual(risen.purse, { credits: 486, parts: 8 });
});

test("whoever fell comes back without having learned", () => {
  const one = recruit(mini, def, rich(decided(begun, "attacker").state), "welder", 0);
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

const levels = { experience: 20, cost: { credits: 10 }, shield: 2, most: 2 };
const division = {
  ...{ level: 3, raised: 50 },
  steps: [
    { map: "hangar", joins: [], reward: { credits: 9 }, foes: [1, 1].map((rank) => ({ role: 0, rank })) },
  ],
};
const long: LadderDef = {
  ...def,
  levels,
  division,
  armies: { amber: ["medic", "slinger"], violet: ["welder"] },
};
const top = (more: Partial<LadderState["squads"][number]> = {}) => ({
  ...{ id: "a1", unit: "launcher", experience: 0, ...more },
});

test("on the highest rank experience and money buy levels, up to a limit", () => {
  const state = { ...rich(fresh), squads: [top({ experience: 45 })] };
  assert.throws(() => train(mini, def, state, "a1"), /cannot train/, "this ladder has no levels");
  assert.throws(() => train(mini, long, { ...state, purse: { credits: 9 } }, "a1"), /Too little/);
  const one = train(mini, long, state, "a1");
  assert.deepEqual([one.squads[0], one.purse.credits], [top({ experience: 25, level: 1 }), 490]);
  const two = train(mini, long, one, "a1");
  assert.equal(two.squads[0]?.level, 2);
  assert.throws(
    () => train(mini, long, { ...two, squads: [top({ experience: 99, level: 2 })] }, "a1"),
    /cannot/,
  );
  // Whoever still has a rank to go rises first
  const welder = { ...state, squads: [{ id: "a1", unit: "welder", experience: 99 }] };
  assert.throws(() => train(mini, long, welder, "a1"), /cannot train/);
});

test("whoever is on the highest rank learns for the next level, until there is none", () => {
  const after = (squad: LadderState["squads"][number]) => {
    const state = { ...rich(fresh), squads: [squad] };
    const { battle } = ladderBattle(mini, long, state);
    assert.ok(battle);
    return afterBattle(mini, long, state, { ...battle, winner: "attacker" });
  };
  assert.deepEqual(after(top()).report.squads, [{ id: "a1", unit: "launcher", learned: 20, ready: true }]);
  assert.deepEqual(after(top({ level: 2 })).state.squads, [top({ level: 2 })]);
});

test("after the last battle the same army goes on in a division, against more and more", () => {
  const done = { ...rich(fresh), won: def.steps.length, fought: 5, squads: [top({ level: 1 })] };
  assert.throws(() => nextDivision(def, done), /no next division/);
  assert.throws(() => nextDivision(long, { ...done, won: 1 }), /no next division/);
  const first = nextDivision(long, done);
  assert.deepEqual([first.division, first.won, first.squads], [1, 0, done.squads]);
  assert.equal(stepOf(long, first), division.steps[0]);
  // All roles can still join
  assert.deepEqual(recruitsOf(long, first, 0), ["medic", "slinger"]);
  const shields = (state: LadderState) =>
    ladderBattle(mini, long, state).battle?.squads.map(({ id, unit, shield }) => [id, unit, shield]);
  assert.deepEqual(shields(first), [
    ["a1", "launcher", 2],
    ["d1", "welder", 6],
    ["d2", "welder", 6],
  ]);
  const second = nextDivision(long, { ...first, won: 1 });
  assert.deepEqual(shields(second), [
    ["a1", "launcher", 2],
    ["d1", "launcher", 12],
    ["d2", "welder", 12],
  ]);
  assert.deepEqual(rewardOf(long, second, "routine"), { credits: 9 });
});

test("divisions and levels are read from storage, but only where the story has them", () => {
  const state = { ...begun, division: 2, squads: [top({ level: 2 })] };
  assert.deepEqual(readLadder(mini, long, JSON.parse(JSON.stringify(state))), state);
  assert.equal(readLadder(mini, def, state), null);
  assert.equal(readLadder(mini, long, { ...state, won: 2 }), null, "a division is shorter");
  assert.equal(readLadder(mini, long, { ...state, division: -1 }), null);
  assert.equal(readLadder(mini, long, { ...state, squads: [top({ level: 3 })] }), null);
});

test("the enemy is never the own faction, and all others get their turn", () => {
  const armies = { amber: ["welder"], violet: ["medic"], strays: ["fencer"] };
  const three = { ...def, armies, steps: [...def.steps, ...def.steps] };
  const foes = [0, 1, 2, 3].map((won) => foeOf(three, { ...begun, won }));
  assert.deepEqual([...new Set(foes)].sort(), ["strays", "violet"]);
  assert.deepEqual(foes.slice(0, 2), foes.slice(2));
});

test("enemies come in the rank the step asks for", () => {
  const steps = [{ map: "hangar", joins: [0], reward: {}, foes: [{ role: 0, rank: 2 }] }];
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
    { ...begun, purse: null },
    { ...begun, purse: { credits: -1 } },
    { ...begun, purse: { credits: "9" } },
    { ...begun, squads: [...begun.squads, ...begun.squads] },
    { ...begun, squads: [{ id: "a1", unit: "ghost", experience: 0 }] },
    { ...begun, squads: [{ id: "a1", unit: "welder", experience: "7" }] },
    { ...begun, squads: [null] },
  ];
  for (const stored of wrong) assert.equal(readLadder(mini, def, stored), null, JSON.stringify(stored));
  // A challenge that the story no longer has
  assert.equal(readLadder(mini, def, { ...begun, challenge: "gone" })?.challenge, "routine");
});

test("an army from before there was a purse goes on", () => {
  // As version 0.19 kept it
  const old = { ladder: "roster", faction: "amber", difficulty: "normal", seed: 1, fought: 2 };
  const squads = ["welder", "launcher"].map((unit, index) => ({ id: `a${index + 1}`, unit, experience: 3 }));
  const complete = readLadder(mini, def, { ...old, won: 1, squads });
  assert.deepEqual(complete, { ...old, won: 1, squads, purse: {}, challenge: "routine" });
  // Here somebody was still to join: the last victory pays for it
  const waiting = readLadder(mini, def, { ...old, won: 2, squads });
  assert.deepEqual(waiting?.purse, def.steps[1]?.reward);
  assert.deepEqual(readLadder(mini, def, { ...old, won: 0, fought: 0, squads: [] })?.purse, def.start);
  // More than fit in today
  const small = { ...def, limit: 1 };
  const large = readLadder(mini, small, { ...old, won: 1, squads });
  assert.equal(large?.squads.length, 2);
  assert.deepEqual(recruitsOf(small, large as LadderState, 0), []);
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
  const next = rich(decided(begun, "attacker").state);
  assert.deepEqual(recruitsOf(more, next, 1), ["welder", "slinger", "fencer"]);
  assert.throws(() => recruit(mini, more, next, "medic", 1), /cannot join/);
  assert.equal(recruit(mini, more, next, "fencer", 1).squads.at(-1)?.unit, "fencer");
  assert.deepEqual(rosterOf(more, "amber", 1), {
    open: ["welder", "slinger", "fencer"],
    locked: [{ unit: "medic", wins: 5 }],
  });
});
