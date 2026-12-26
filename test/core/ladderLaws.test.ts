// Laws (GAME_DESIGN §6): what is different in every battle of a division, for both sides alike.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import { ladderBattle } from "../../src/core/ladderBattle.ts";
import { doctrineOf, lawOf, lawsOf, twistOf } from "../../src/core/ladderChance.ts";
import { freeBattle, readFreeChoice } from "../../src/core/ladderFree.ts";
import type { LadderDef, StoryPack } from "../../src/story/types.ts";
import story from "../fixtures/stories/mini/story.ts";

const mini: StoryPack = story;
const roster = findLadder(mini, "roster") as LadderDef;
const def: LadderDef = {
  ...roster,
  division: {
    level: 0,
    raised: 0,
    steps: [{ map: "arcade", joins: [], reward: {}, foes: [{ role: 0, rank: 1 }] }],
  },
  laws: [
    { id: "padded", shield: 6 },
    { id: "hurry", closing: { from: 3, to: "wires" } },
    { id: "greasy", features: [{ terrain: "grease", count: [2, 2], size: [2, 2], columns: [3, 5] }] },
  ],
};
const army = (division: number): LadderState => ({
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 5 }),
  squads: [{ id: "a1", unit: "welder", experience: 0 }],
  ...(division > 0 && { division }),
});
/** The division in which this law holds. */
const under = (id: string) => [1, 2, 3].find((division) => lawOf(def, army(division))?.id === id) ?? 0;

test("each division has a law, and all of them come before one comes again", () => {
  assert.equal(lawOf(def, army(0)), null);
  const ids = [1, 2, 3].map((division) => lawOf(def, army(division))?.id);
  assert.deepEqual([...ids].sort(), ["greasy", "hurry", "padded"]);
  assert.equal(lawOf(def, army(4))?.id, ids[0]);
  assert.equal(lawOf(roster, army(1)), null);
});

test("it changes the shields, the edge or the ground, the same for both sides", () => {
  const fight = (id: string) => ladderBattle(mini, def, army(under(id))).battle ?? assert.fail();
  assert.deepEqual(
    fight("padded").squads.map(({ shield }) => shield),
    [6, 6],
  );
  assert.deepEqual(fight("hurry").closing, { from: 3, to: "wires" });
  assert.deepEqual(
    fight("hurry").squads.map(({ shield }) => shield),
    [0, 0],
  );
  const greasy = (id: string) =>
    Object.values(fight(id).board).filter(({ terrain }) => terrain === "grease").length;
  assert.equal(greasy("greasy"), 8);
  assert.equal(greasy("padded"), 0);
});

test("it can give both sides more orders, but only where there are any", () => {
  const loud: LadderDef = { ...def, laws: [{ id: "loud", orders: 1 }] };
  const ordersWith = (ladder: LadderDef) => ladderBattle(mini, ladder, army(1)).battle?.orders;
  assert.deepEqual(ordersWith(loud), { attacker: 0, defender: 0 });
  const rules = { ...loud, orders: { from: 1, choice: 1 } };
  assert.deepEqual(ordersWith(rules), { attacker: 2, defender: 2 });
  assert.deepEqual(ordersWith({ ...rules, laws: [] }), { attacker: 1, defender: 1 });
});

test("everybody can begin hurt, or without their abilities", () => {
  const fight = (law: NonNullable<LadderDef["laws"]>[number]) =>
    ladderBattle(mini, { ...def, laws: [law] }, army(1)).battle ?? assert.fail();
  const whole = fight({ id: "padded", shield: 6 });
  const weary = fight({ id: "weary", wounds: 25 });
  assert.deepEqual(
    weary.squads.map(({ health }) => health),
    whole.squads.map(({ health }) => health - Math.floor(health / 4)),
  );
  const quiet = fight({ id: "quiet", silence: 2 });
  assert.ok(quiet.squads.some(({ reload }) => reload.length > 0));
  for (const { id, reload } of quiet.squads) {
    // Counted down when a turn begins, and the first one has begun
    assert.ok(reload.every((turns) => turns === (id === quiet.active ? 2 : 3)));
    assert.ok(!("silence" in (quiet.squads[0] ?? {})));
  }
  assert.ok(whole.squads.every(({ reload }) => reload.every((turns) => turns === 0)));
});

test("it can bring wind, and riders who come later, but not where there are captains", () => {
  const wind = { every: 3, force: 1, blows: [1, 4] } as const;
  const laws = [{ id: "rough", wind, reserves: { from: 3, part: 2 } }];
  const squads = ["a1", "a2"].map((id) => ({ id, unit: "welder", experience: 0 }));
  const on = (captains: boolean) => {
    const boards = mini.boards?.map((one) => (captains ? { ...one, captains: { shield: 5 } } : one)) ?? [];
    const state = { ...army(1), squads };
    return ladderBattle({ ...mini, boards }, { ...def, laws }, state).battle ?? assert.fail();
  };
  assert.equal(on(false).wind?.every, 3);
  assert.equal(
    on(false).reserves?.squads.some(({ side }) => side === "attacker"),
    true,
  );
  assert.equal(on(true).reserves, null);
});

test("it can bring captains, but not where there is another way to win, and a rhythm", () => {
  const rhythm = { every: 2, swap: ["grease", "wires"] } as const;
  const laws = [{ id: "chiefs", captains: { shield: 7 }, rhythm, reserves: { from: 3, part: 2 } }];
  const on = (change: Partial<NonNullable<StoryPack["boards"]>[number]>) => {
    const boards = mini.boards?.map((one) => ({ ...one, ...change })) ?? [];
    return ladderBattle({ ...mini, boards }, { ...def, laws }, army(1)).battle ?? assert.fail();
  };
  const chiefs = on({});
  assert.deepEqual([chiefs.captains?.shield, chiefs.reserves], [7, null]);
  assert.deepEqual(chiefs.rhythm, rhythm);
  assert.ok(chiefs.squads.every(({ shield }) => shield === 7));
  assert.equal(on({ circle: { points: 3 } }).captains, null);
  assert.equal(on({ reserves: { from: 2, part: 2 } }).captains, null);
  assert.equal(on({ captains: { shield: 2 } }).captains?.shield, 2);
});

test("a free battle can have one as well", () => {
  const choice = readFreeChoice(mini, def, { law: "padded" });
  assert.equal(choice.law, "padded");
  assert.ok(freeBattle(mini, def, choice, 1).battle?.squads.every(({ shield }) => shield === 6));
  assert.equal(readFreeChoice(mini, def, { law: "gravity" }).law, undefined);
});
