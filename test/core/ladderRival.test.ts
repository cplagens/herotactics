// Enemies who come back (GAME_DESIGN §6). Of `mini`: violet leads medic (role 0) and slinger (role 1).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BattleState, Side } from "../../src/core/battle/state.ts";
import { afterBattle, findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import { foesOf, ladderBattle, rivalOf } from "../../src/core/ladderBattle.ts";
import type { Feat } from "../../src/core/ladderDeeds.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import { type Rival, withRival } from "../../src/core/ladderRival.ts";
import type { LadderDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def: LadderDef = {
  ...(findLadder(mini, "roster") as LadderDef),
  names: { amber: ["Ada", "Bo", "Cy"], violet: ["Vi", "Wu", "Xe"] },
  rivals: { shield: 5, most: 2, price: { credits: 10 } },
};
/** Before the third battle: a medic and a slinger wait. */
const state: LadderState = {
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 3 }),
  won: 2,
  squads: [
    { id: "a1", unit: "welder", experience: 0, name: 0 },
    { id: "a2", unit: "welder", experience: 0, name: 1 },
  ],
};
const did = (routed: number, damage = 9): Feat => ({ damage, routed, leaders: 0 });

/** The battle as it ends: who is routed, and who has done what. */
function ended(from: LadderState, winner: Side, down: readonly string[], feats: Record<string, Feat>) {
  const { battle } = ladderBattle(mini, def, from);
  assert.ok(battle);
  const squads = battle.squads.map((squad) => (down.includes(squad.id) ? { ...squad, health: 0 } : squad));
  const over: BattleState = { ...battle, squads, winner };
  return afterBattle(mini, def, from, over, new Map(Object.entries(feats)));
}

test("whoever has routed somebody and still stands comes back with a name", () => {
  const { state: after, report } = ended(state, "defender", ["a1", "a2"], { d1: did(0, 30), d2: did(2) });
  assert.equal(report.rival?.kind, "new");
  assert.deepEqual({ ...after.rivals?.violet, name: 0 }, { name: 0, role: 1, level: 1, routed: 2 });
  assert.equal(rivalOf(def, after)?.id, "d2");
  // Stronger than anybody else of its kind
  const squads = ladderBattle(mini, def, after).battle?.squads ?? [];
  assert.deepEqual(
    squads.filter(({ side }) => side === "defender").map(({ shield }) => shield),
    [0, 5],
  );
});

test("nobody becomes a rival who was routed, or has routed nobody", () => {
  assert.equal(ended(state, "attacker", ["a1", "d1", "d2"], { d1: did(1) }).state.rivals, undefined);
  assert.equal(ended(state, "defender", ["a1", "a2"], {}).report.rival, null);
});

const rival: Rival = { name: 1, role: 1, level: 1, routed: 2 };
const met: LadderState = { ...state, rivals: { violet: rival } };

test("each time it gets away it grows, up to a limit", () => {
  const once = ended(met, "defender", ["a1", "a2"], { d2: did(1) });
  assert.equal(once.report.rival?.kind, "stronger");
  assert.deepEqual(once.state.rivals?.violet, { ...rival, level: 2, routed: 3 });
  assert.equal(ended(once.state, "defender", ["a1", "a2"], {}).state.rivals?.violet?.level, 2);
});

test("whoever routs it gets the price, also in a battle that is lost", () => {
  const lost = ended(met, "defender", ["a1", "a2", "d2"], {});
  assert.equal(lost.report.rival?.kind, "beaten");
  assert.deepEqual(lost.report.earned, { credits: 15 });
  assert.equal(lost.state.rivals, undefined);
  const strong = { ...met, rivals: { violet: { ...rival, level: 2 } } };
  assert.equal(ended(strong, "defender", ["a1", "a2", "d2"], {}).report.earned.credits, 25);
});

test("it takes the place of its role, or that of the lowest", () => {
  const foes = [
    { role: 0, rank: 2 },
    { role: 1, rank: 1 },
    { role: 1, rank: 2 },
  ];
  assert.equal(withRival(foes, rival).at, 2);
  const other = withRival(foes, { ...rival, role: 5 });
  assert.equal(other.at, 1);
  assert.deepEqual(other.foes[1], { role: 5, rank: 1 });
  assert.deepEqual(withRival(foes, undefined), { foes, at: -1 });
  // In a battle where only medics come
  assert.deepEqual(foesOf(mini, def, { ...met, won: 0 }), ["slinger"]);
});

test("a rival survives storage, nonsense does not", () => {
  assert.deepEqual(readLadder(mini, def, JSON.parse(JSON.stringify(met)))?.rivals, met.rivals);
  for (const broken of [{ ...rival, level: 3 }, { ...rival, name: 9 }, { ...rival, role: -1 }, null, "Vi"]) {
    const read = readLadder(mini, def, { ...met, rivals: { violet: broken } });
    assert.ok(read && read.rivals === undefined);
  }
  assert.equal(readLadder(mini, def, { ...met, rivals: { pink: rival } })?.rivals, undefined);
});
