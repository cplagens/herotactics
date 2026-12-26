// Mist (GAME_DESIGN §6): two clear rounds, then two in which nobody sees further than two hexes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDistances } from "../../../src/ai/battle/distances.ts";
import { abilityTargets } from "../../../src/core/battle/abilities.ts";
import { drawBoard } from "../../../src/core/battle/board.ts";
import { mistTurnsIn, sightIn } from "../../../src/core/battle/mist.ts";
import { reachOf } from "../../../src/core/battle/reach.ts";
import { type BattleState, findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { distance } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import type { BoardDef, MistDef } from "../../../src/story/types.ts";
import { at, battleOf, play, raised, refusal, rules } from "../../fixtures/battle.ts";

const mist: MistDef = { every: 2, sight: 2 };
const shot: Command = { type: "attack", squad: "a1", target: "d1" };

function misty(start: GameState, round: number): GameState & { readonly battle: BattleState } {
  assert.ok(start.battle);
  return { ...start, battle: { ...start.battle, mist, round } };
}

test("it comes after so many rounds, stays as long and lifts again", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((round) => Number.isFinite(sightIn({ mist }, round))),
    [false, false, true, true, false, false, true],
  );
  assert.deepEqual(
    [1, 2, 3].map((round) => mistTurnsIn({ mist, round })),
    [2, 1, 2],
  );
  assert.equal(sightIn({ mist: null }, 3), Number.POSITIVE_INFINITY);
});

test("no attack and no ability goes further than one can see, not even from high ground", () => {
  const archers = battleOf([at("slinger", 1, 0)], [at("slinger", 4, 0)]);
  assert.equal(play(misty(archers, 2), shot).events[0]?.type, "squadHit");
  assert.equal(refusal(misty(archers, 3), shot), "outOfRange");
  const close = battleOf([at("slinger", 2, 0)], [at("slinger", 4, 0)]);
  assert.equal(play(misty(close, 3), shot).events[0]?.type, "squadHit");
  assert.equal(refusal(misty(raised(archers, 1, 0, 1), 3), shot), "outOfRange");

  const winch = battleOf([at("winch", 0, 4)], [at("welder", 3, 4)]);
  const pulls = (round: number) => {
    const { battle } = misty(winch, round);
    return abilityTargets(rules, battle, findSquad(battle, "a1") ?? assert.fail()).length;
  };
  assert.deepEqual([pulls(2), pulls(3)], [1, 0]);
});

test("the reach of a squad and the ways of the AI know about it", () => {
  const start = battleOf([at("slinger", 0, 0)], [at("welder", 4, 4)]);
  const furthest = (round: number, acted = false) => {
    const { battle } = misty(start, round);
    const squad = { ...(findSquad(battle, "a1") ?? assert.fail()), acted };
    const { strikes } = reachOf(rules, { ...battle, moved: true }, squad);
    return Math.max(...strikes.map((hex) => distance(hex, squad.hex)));
  };
  assert.deepEqual([furthest(2), furthest(3)], [3, 2]);
  // Its next turn comes in the next round
  assert.deepEqual([furthest(2, true), furthest(4, true)], [2, 3]);

  const row = battleOf([at("slinger", 1, 0)], [at("welder", 4, 0)]);
  const wayIn = (round: number) => {
    const { battle } = misty(row, round);
    return createDistances(rules, battle.board).wayOf(battle, "a1");
  };
  assert.equal(wayIn(2), 0);
  assert.ok(wayIn(3) > 0);
});

test("everybody is told when it comes and when it lifts", () => {
  const start = misty(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), 2);
  let state: GameState = start;
  const told: (number | null)[] = [];
  while ((state.battle?.round ?? 9) < 6) {
    const next = play(state, { type: "endTurn", squad: state.battle?.active ?? "" });
    state = next.state;
    told.push(...next.events.flatMap((event) => (event.type === "mistMoved" ? [event.sight] : [])));
  }
  assert.deepEqual(told, [2, null]);
});

test("a place brings its mist along", () => {
  const def: BoardDef = { id: "field", columns: 12, rows: 8, ground: "deck", features: [], mist };
  assert.deepEqual(drawBoard(rules, def, 1).mist, mist);
});
