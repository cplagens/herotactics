// Welders hit welders for 9 − 3 = 6: with 15 % luck that is 5 to 7.
import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../../../src/core/apply.ts";
import { type Foreseen, foresee } from "../../../src/core/battle/foresee.ts";
import { evenLuck, LUCK, withLuck } from "../../../src/core/battle/luck.ts";
import type { Squad } from "../../../src/core/battle/state.ts";
import type { BattleCommand, GameEvent } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import { seedRng } from "../../../src/core/rng.ts";
import type { GameState } from "../../../src/core/state.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import { at, battleOf, rules } from "../../fixtures/battle.ts";

const attack: BattleCommand = { type: "attack", squad: "a1", target: "d1" };

function lucky(state: GameState, seed = 1): GameState {
  assert.ok(state.battle);
  return { ...state, random: seedRng(seed, "test"), battle: { ...state.battle, luck: LUCK } };
}
const duel = (change: Record<string, Partial<Squad>> = {}) =>
  lucky(battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], change));

function eventsOf(state: GameState, command: BattleCommand): readonly GameEvent[] {
  const result = apply(rules, state, command);
  assert.ok(result.ok);
  return result.events;
}
function foreseen(state: GameState, command: BattleCommand): readonly Foreseen[] {
  const result = foresee(rules, state, command);
  assert.ok(result.ok);
  return result.events;
}
const short = (events: readonly Foreseen[]) =>
  events.map(({ event, certain, span }) => [event.type, certain, span?.damage ?? null]);

test("the spread is 15 percent, rounded, and small hits have none", () => {
  const { battle } = duel();
  assert.ok(battle);
  const most = (damage: number) => withLuck(battle, damage, (spread) => spread, false) - damage;
  assert.deepEqual([1, 3, 4, 9, 10, 16, 17].map(most), [0, 0, 1, 1, 2, 2, 3]);
  assert.equal(withLuck(battle, 9, evenLuck, false), 9);
});

test("every amount in the span comes up, about equally often, and none outside", () => {
  const seen = new Map<number, number>();
  for (let seed = 0; seed < 600; seed++) {
    const [hit] = eventsOf(lucky(duel(), seed), attack);
    assert.ok(hit?.type === "squadHit");
    seen.set(hit.damage, (seen.get(hit.damage) ?? 0) + 1);
  }
  assert.deepEqual([...seen.keys()].sort(), [5, 6, 7]);
  assert.ok([...seen.values()].every((count) => count > 150));
});

test("the same state gives the same result", () => {
  assert.deepEqual(eventsOf(duel(), attack), eventsOf(duel(), attack));
});

test("both ends of an exchange are foreseen", () => {
  assert.deepEqual(short(foreseen(duel(), attack)), [
    ["squadHit", true, [5, 7]],
    ["squadHit", true, [5, 7]],
  ]);
});

test("what only luck brings about is not certain", () => {
  // Routed by 6 or 7, otherwise it strikes back, weakened by its wounds but from above: 5, give or take 1
  assert.deepEqual(short(foreseen(duel({ d1: { health: 6 } }), attack)), [
    ["squadHit", true, [5, 7]],
    ["squadRouted", false, null],
    ["squadHit", false, [4, 6]],
    ["battleEnded", false, null],
  ]);
  assert.deepEqual(short(foreseen(duel({ d1: { health: 5 } }), attack)), [
    ["squadHit", true, [5, 7]],
    ["squadRouted", true, null],
    ["battleEnded", true, null],
  ]);
});

test("whatever happens was foreseen", () => {
  const states = [
    duel(),
    duel({ d1: { health: 6 } }),
    duel({ d1: { health: 13 } }),
    duel({ a1: { health: 5 } }),
  ];
  const blast: BattleCommand = { type: "useAbility", squad: "a1", ability: 0, target: fromOffset(3, 2) };
  const crowd = lucky(
    battleOf([at("launcher", 0, 2)], [at("welder", 2, 2), at("welder", 3, 2)], { d1: { health: 5 } }),
  );
  const cases = [...states.map((state) => ({ state, command: attack })), { state: crowd, command: blast }];
  for (const { state, command } of cases) {
    const all = foreseen(state, command);
    for (let seed = 0; seed < 100; seed++) {
      const events = eventsOf(lucky(state, seed), command);
      for (const event of events) {
        if (event.type !== "squadHit") continue;
        const match = all.find(
          (one) =>
            one.event.type === "squadHit" &&
            one.event.squad === event.squad &&
            one.event.target === event.target,
        );
        const [least, most] = match?.span?.damage ?? [0, 0];
        assert.ok(least <= event.damage && event.damage <= most, `${event.damage} not in ${least}–${most}`);
      }
      for (const { event, certain } of all) {
        if (certain) assert.ok(events.some(({ type }) => type === event.type));
      }
    }
  }
});

test("nobody can look at the dice beforehand", () => {
  const state = duel();
  assert.notDeepEqual(viewFor(rules, state, "amber").random, state.random);
  assert.deepEqual(foreseen(lucky(state, 2), attack), foreseen(lucky(state, 3), attack));
});
