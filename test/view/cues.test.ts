import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../../src/core/apply.ts";
import { battleEvents, type Command } from "../../src/core/commands.ts";
import { fromOffset, type Hex } from "../../src/core/hex.ts";
import type { GameState } from "../../src/core/state.ts";
import { type Beat, beatsOf, IMPACT } from "../../src/view/beats.ts";
import { cuesOf } from "../../src/view/cues.ts";
import { at, battleOf, rules } from "../fixtures/battle.ts";

function beatsAfter(state: GameState, command: Command): Beat[] {
  const result = apply(rules, state, command);
  assert.ok(result.ok && state.battle);
  return beatsOf(state.battle, battleEvents(result.events)).filter(({ duration }) => duration > 0);
}
const names = (beat: Beat | undefined) => (beat ? cuesOf(beat).map(({ cue }) => cue) : []);

test("a blow is heard coming and lands when it is seen to", () => {
  const [blow] = beatsAfter(battleOf([at("welder", 1, 2)], [at("welder", 2, 2)]), {
    type: "attack",
    squad: "a1",
    target: "d1",
  });
  assert.ok(blow);
  const cues = cuesOf(blow);
  assert.deepEqual(names(blow), ["swing", "strike"]);
  assert.equal(cues.at(-1)?.at, IMPACT);
  assert.equal(cues[0]?.unit, "welder");
});

test("two steps for each hex, spread over the way", () => {
  const state = battleOf([at("welder", 0, 2)], [at("welder", 3, 2)]);
  const [walk] = beatsAfter(state, { type: "moveSquad", squad: "a1", to: fromOffset(2, 2) });
  assert.ok(walk);
  const cues = cuesOf(walk);
  assert.deepEqual(names(walk), ["step", "step", "step", "step"]);
  assert.deepEqual(
    cues.map(({ at }) => at),
    [0.125, 0.375, 0.625, 0.875],
  );
});

const hex = (q: number, r: number): Hex => ({ q, r });
/** Only what the cues look at. */
const beatOf = (events: Beat["events"]): Beat => {
  const { battle } = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)]);
  assert.ok(battle);
  return { events, before: battle, after: battle, duration: 800, hold: 0, decides: false, labels: [] };
};

test("a blast drowns out the blows, and blasts set off by it follow one another", () => {
  const burst = { type: "obstacleBurst", squad: "a1", obstacle: "barrel", hexes: [], shot: false } as const;
  const hit = {
    type: "squadHit",
    squad: "a1",
    target: "d1",
    counter: false,
    damage: 4,
    absorbed: 0,
    health: 3,
  } as const;
  const chain = [1, 2, 3, 4, 5].map((q) => ({ ...burst, hex: hex(q, 0) }));
  const cues = cuesOf(beatOf([...chain, hit]));
  assert.deepEqual(
    cues.map(({ cue }) => cue),
    ["burst", "burst", "burst"],
  );
  assert.equal(new Set(cues.map(({ at }) => at)).size, 3);
});

test("nobody hears somebody land at the bottom of a chasm", () => {
  const fell = { type: "squadFell", squad: "d1", deep: true, damage: 9, absorbed: 0, health: 0 } as const;
  assert.deepEqual(names(beatOf([fell, { type: "squadRouted", squad: "d1" }])), ["drop"]);
  assert.deepEqual(names(beatOf([{ type: "squadRouted", squad: "d1" }])), ["rout"]);
});
