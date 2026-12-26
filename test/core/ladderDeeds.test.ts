// Names and deeds of the squads of a ladder (GAME_DESIGN §6). Of `mini`: welder health 20, attack 9; slinger range 3.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BattleEvent } from "../../src/core/commands.ts";
import { afterBattle, findLadder, type LadderState, recruit, startLadder } from "../../src/core/ladder.ts";
import { ladderBattle } from "../../src/core/ladderBattle.ts";
import { nameOf, tally } from "../../src/core/ladderDeeds.ts";
import { merge } from "../../src/core/ladderMerge.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import type { LadderDef } from "../../src/story/types.ts";
import { at, battleOf, play } from "../fixtures/battle.ts";
import mini from "../fixtures/stories/mini/story.ts";

const names = { amber: ["Ada", "Bo", "Cy", "Di"], violet: ["Vi", "Wu", "Xe", "Yo"] };
const def: LadderDef = { ...(findLadder(mini, "roster") as LadderDef), names };
const rich = {
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 }),
  purse: { credits: 500, parts: 9 },
};
const army = (count: number): LadderState =>
  Array.from({ length: count }).reduce<LadderState>((state) => recruit(mini, def, state, "welder", 0), rich);
const called = (state: LadderState) => state.squads.map((squad) => nameOf(def, state, squad));

test("everybody who joins has a name of their own, from the names of the faction", () => {
  const all = called(army(3));
  assert.equal(new Set(all).size, 3);
  assert.ok(all.every((name) => name && names.amber.includes(name)));
  // A story without names goes on without
  const plain = findLadder(mini, "roster") as LadderDef;
  const [squad] = recruit(mini, plain, rich, "welder", 0).squads;
  assert.ok(squad && !("name" in squad) && nameOf(plain, rich, squad) === null);
});

test("an army from before there were names gets some, and keeps them", () => {
  const old = {
    ...army(3),
    squads: army(3).squads.map(({ id, unit, experience }) => ({ id, unit, experience })),
  };
  const read = readLadder(mini, def, old);
  assert.ok(read);
  assert.equal(new Set(called(read)).size, 3);
  assert.deepEqual(readLadder(mini, def, JSON.parse(JSON.stringify(read))), read);
  // Nonsense from storage: a name nobody has, one twice, deeds that are none
  const [first, second, third] = army(3).squads;
  const broken = {
    ...army(3),
    squads: [
      { ...first, name: 99 },
      { ...second, name: 1 },
      { ...third, name: 1, deeds: "many" },
    ],
  };
  const mended = readLadder(mini, def, broken);
  assert.ok(mended && new Set(called(mended)).size === 3 && called(mended).every(Boolean));
  assert.ok(mended.squads.every(({ deeds }) => deeds === undefined));
});

test("a blow counts for whoever strikes it, also in return, and never against the own side", () => {
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2), at("welder", 4, 4)], {
    d1: { health: 5 },
  });
  assert.ok(start.battle);
  const { events } = play(start, { type: "attack", squad: "a1", target: "d1" });
  const feats = tally(start.battle, events);
  const [hit] = events;
  assert.ok(hit?.type === "squadHit");
  assert.deepEqual(feats.get("a1"), { damage: hit.damage, routed: 1, leaders: 0 });
  assert.equal(feats.get("d1"), undefined);
  const own: BattleEvent = {
    type: "squadHit",
    squad: "d1",
    target: "d2",
    damage: 4,
    absorbed: 0,
    health: 0,
    counter: false,
  };
  assert.equal(tally(start.battle, [own, { type: "squadRouted", squad: "d2" }]).size, 0);
});

test("a shove into a chasm, poison and burning ground count for whoever is behind it", () => {
  const { battle } = battleOf(
    [at("welder", 1, 2), at("chemist", 0, 0)],
    [at("hulk", 2, 2), at("welder", 4, 4)],
  );
  assert.ok(battle);
  const feats = tally(battle, [
    { type: "turnStarted", squad: "a2" },
    { type: "squadPoisoned", squad: "a2", target: "d1", damage: 3, turns: 2 },
    { type: "turnStarted", squad: "a1" },
    { type: "squadFell", squad: "d2", deep: true, damage: 20, absorbed: 0, health: 0 },
    { type: "squadRouted", squad: "d2" },
    { type: "turnStarted", squad: "d1" },
    { type: "poisonHurt", squad: "d1", damage: 3, health: 0 },
    { type: "squadRouted", squad: "d1" },
  ]);
  assert.deepEqual(feats.get("a1"), { damage: 20, routed: 1, leaders: 0 });
  assert.deepEqual(feats.get("a2"), { damage: 3, routed: 1, leaders: 0 });
  const led: LadderDef = { ...def, bosses: { violet: "hulk" } };
  assert.equal(
    tally(
      battle,
      [
        { type: "squadHit", squad: "a1", target: "d1", damage: 40, absorbed: 0, health: 0, counter: false },
        { type: "squadRouted", squad: "d1" },
      ],
      led,
    ).get("a1")?.leaders,
    1,
  );
});

test("deeds add up over the battles, and the report names the best of the last one", () => {
  const state = army(2);
  const { battle } = ladderBattle(mini, def, state);
  assert.ok(battle);
  const feats = new Map([
    ["a1", { damage: 12, routed: 0, leaders: 0 }],
    ["a2", { damage: 30, routed: 2, leaders: 1 }],
  ]);
  const once = afterBattle(mini, def, state, { ...battle, winner: "attacker" }, feats);
  assert.deepEqual(once.report.best, { id: "a2", damage: 30, routed: 2, leaders: 1 });
  const twice = afterBattle(mini, def, once.state, { ...battle, winner: "defender" }, feats);
  assert.deepEqual(twice.state.squads[1]?.deeds, { battles: 2, damage: 60, routed: 4, leaders: 2 });
  const quiet = afterBattle(mini, def, state, { ...battle, winner: "attacker" });
  assert.equal(quiet.report.best, null);
});

test("whoever merges keeps the name of the first and the deeds of both", () => {
  const units = mini.units.map((unit) => ({ ...unit }));
  const rules = { ...mini, units };
  const both: LadderDef = {
    ...def,
    armies: { ...def.armies, amber: ["welder", "slinger", "hulk"] },
    steps: def.steps.map((step) => ({ ...step, joins: [0, 1, 2] })),
    merge: { role: 2, from: 1, to: 1, cost: {} },
  };
  const deeds = { battles: 1, damage: 5, routed: 1, leaders: 0 };
  let state = recruit(rules, both, recruit(rules, both, rich, "welder", 0), "slinger", 0);
  state = { ...state, squads: state.squads.map((squad) => ({ ...squad, deeds })) };
  const merged = merge(rules, both, state, 0, ["a1", "a2"], "hulk");
  assert.equal(merged.squads.length, 1);
  assert.equal(merged.squads[0]?.name, state.squads[0]?.name);
  assert.deepEqual(merged.squads[0]?.deeds, { battles: 2, damage: 10, routed: 2, leaders: 0 });
});
