// What chance makes of a battle of a ladder (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import { foesOf, ladderBattle, takeWay } from "../../src/core/ladderBattle.ts";
import { doctrineOf, lawOf, lawsOf, rolesOf, twistOf } from "../../src/core/ladderChance.ts";
import type { LadderDef, StoryPack } from "../../src/story/types.ts";
import story from "../fixtures/stories/mini/story.ts";

const mini: StoryPack = story;
const roster = findLadder(mini, "roster") as LadderDef;
const foes = [
  { role: 0, rank: 1 },
  { role: 0, rank: 1 },
];
const step = { map: "arcade", joins: [], reward: {}, foes };
const def: LadderDef = {
  ...roster,
  steps: [step, step, { ...step, boss: true }],
  division: { level: 0, raised: 0, steps: [step, step] },
  laws: [
    { id: "padded", shield: 6 },
    { id: "hurry", closing: { from: 3, to: "wires" } },
    { id: "later", shield: 2, closing: { from: 5, to: "wires" } },
  ],
  twists: { from: 2, chance: 100 },
  doctrines: { from: 2, chance: 100, kinds: [{ id: "ranged", roles: [1, 0] }] },
};
const army = (change: Partial<LadderState> = {}): LadderState => ({
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 5 }),
  squads: [{ id: "a1", unit: "welder", experience: 0 }],
  won: 1,
  ...change,
});

test("a law can hold in a single battle, but not too early and not where a boss is waiting", () => {
  assert.ok(twistOf(def, army()));
  assert.equal(twistOf(def, army({ won: 0 })), null);
  assert.equal(twistOf(def, army({ won: 2 })), null);
  assert.equal(twistOf({ ...def, twists: { from: 2, chance: 0 } }, army()), null);
  // The same after a defeat, so that one can prepare
  assert.equal(twistOf(def, army({ fought: 9 })), twistOf(def, army()));
});

test("in a division it comes on top of the law there, and is never the same one", () => {
  for (let seed = 0; seed < 20; seed++) {
    const state = army({ seed, division: 1, won: 0 });
    assert.equal(lawsOf(def, state).length, 2);
    assert.notEqual(lawOf(def, state), twistOf(def, state));
    const { battle } = ladderBattle(mini, def, state);
    const ids = lawsOf(def, state).map(({ id }) => id);
    const shield = (ids.includes("padded") ? 6 : 0) + (ids.includes("later") ? 2 : 0);
    assert.ok(battle?.squads.every((squad) => squad.shield === shield));
    // Of two edges the earlier one counts
    assert.equal(battle?.closing?.from, ids.includes("hurry") ? 3 : 5);
  }
});

test("a doctrine changes the roles of the enemies, not how many there are", () => {
  assert.equal(doctrineOf(def, army())?.id, "ranged");
  const plain = foesOf(mini, { ...def, doctrines: undefined } as unknown as LadderDef, army());
  const planned = foesOf(mini, def, army());
  assert.equal(planned.length, plain.length);
  assert.equal(new Set(plain).size, 1);
  assert.equal(new Set(planned).size, 2);
  assert.equal(doctrineOf(def, army({ won: 0 })), null);
  assert.equal(doctrineOf(def, army({ won: 2 })), null);
});

test("a plan can trade numbers for ranks, a quarter of the army at most", () => {
  const ranks = (trade: "numbers" | "ranks", ...before: readonly number[]) => {
    const kinds = [{ id: "ranged", roles: [1, 0], trade }];
    const plan: LadderDef = { ...def, doctrines: { from: 2, chance: 100, kinds } };
    const squads = before.map((rank) => ({ role: 0, rank }));
    return rolesOf(plan, army(), squads).map(({ rank }) => rank);
  };
  assert.deepEqual(ranks("numbers", 1, 2, 3, 2, 1, 1, 1, 1), [2, 2, 1, 1, 1, 1, 1, 1, 1, 1]);
  // Beginners have nothing to give
  assert.deepEqual(ranks("numbers", 1, 1, 1, 1), [1, 1, 1, 1]);
  assert.deepEqual(ranks("ranks", 1, 2, 3, 2, 1, 1, 1, 1), [3, 3, 3, 2, 2, 1]);
  assert.deepEqual(ranks("ranks", 1, 1, 1, 1), [2, 2, 1]);
  assert.deepEqual(ranks("ranks", 3, 3, 3, 3), [3, 3, 3]);
});

test("a plan can mirror the army of the player, its highest ranks first", () => {
  const kinds = [{ id: "ranged", roles: [1, 1], mirror: true as const }];
  const plan: LadderDef = { ...def, doctrines: { from: 2, chance: 100, kinds } };
  const foes = [1, 2, 1].map((rank) => ({ role: 0, rank }));
  assert.deepEqual(
    rolesOf(plan, army(), foes, [1, 0]).map(({ role }) => role),
    [1, 0, 1],
  );
  const squad = (id: string, unit: string) => ({ id, unit, experience: 0 });
  const squads = [squad("a1", "slinger")];
  const mirrored = (all: LadderState["squads"]) => new Set(foesOf(mini, plan, army({ squads: all })));
  assert.equal(mirrored(squads).size, 1);
  assert.notDeepEqual(mirrored(squads), mirrored([squad("a1", "welder")]));
  assert.equal(mirrored([...squads, squad("a2", "welder")]).size, 2);
});

test("a doctrine can bring something onto the board", () => {
  const features = [{ terrain: "grease", count: [2, 2], size: [2, 2], columns: [3, 5] }] as const;
  const kinds = [{ id: "ranged", roles: [1, 0], features }];
  const slippery: LadderDef = { ...def, doctrines: { from: 2, chance: 100, kinds } };
  const greasy = (rules: LadderDef) =>
    Object.values(ladderBattle(mini, rules, army()).battle?.board ?? {}).filter(
      ({ terrain }) => terrain === "grease",
    ).length;
  assert.equal(greasy(def), 0);
  assert.equal(greasy(slippery), 8);
});

test("the other way has a chance of its own", () => {
  const wide: LadderDef = {
    ...def,
    armies: { ...def.armies, strays: ["welder", "slinger"] },
    ways: { from: 2, maps: ["hangar"] },
  };
  const twists = Array.from({ length: 12 }, (_, seed) => {
    const usual = army({ seed });
    return [twistOf(wide, usual)?.id, twistOf(wide, takeWay(wide, usual, true))?.id];
  });
  assert.ok(twists.some(([one, other]) => one !== other));
});
