// Enemies who come wave by wave (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { givesUp } from "../../../src/ai/battle/giveUp.ts";
import { apply } from "../../../src/core/apply.ts";
import type { Squad, Waves } from "../../../src/core/battle/state.ts";
import { nextWave } from "../../../src/core/battle/waves.ts";
import { type BattleEvent, battleEvents, type Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, rules } from "../../fixtures/battle.ts";

const second = [{ id: "d2.1", unit: "welder" }];
const third = [{ id: "d3.1", unit: "slinger" }];
const waves: Waves = {
  all: 3,
  every: 3,
  since: 1,
  rest: 5,
  orders: 1,
  boons: [],
  offer: [],
  coming: [second, third],
};

/** a1 stands beside d1, and it is the turn of a1. */
function start(change: Readonly<Record<string, Partial<Squad>>> = {}, more: Partial<Waves> = {}): GameState {
  const state = battleOf([at("welder", 1, 2), at("welder", 0, 4)], [at("welder", 2, 2)], change);
  assert.ok(state.battle);
  return { ...state, battle: { ...state.battle, active: "a1", waves: { ...waves, ...more } } };
}
function play(state: GameState, command: Command) {
  const result = apply(rules, state, command);
  assert.ok(result.ok, result.ok ? "" : result.reason);
  const { battle } = result.state;
  assert.ok(battle && state.battle);
  const events = battleEvents(result.events);
  // The display works everything out from the events
  assert.deepEqual(events.reduce(afterEvent, state.battle).squads.length, battle.squads.length);
  return { battle, events, state: result.state };
}
const came = (events: readonly BattleEvent[]) => events.filter(({ type }) => type === "waveCame");
const strike: Command = { type: "attack", squad: "a1", target: "d1" };

test("when nobody is left the next wave comes, and whoever has cleared the field gets a rest", () => {
  const { battle, events } = play(
    start({ d1: { health: 1 }, a2: { health: 10 }, a1: { health: 18 } }),
    strike,
  );
  assert.equal(battle.winner, null);
  assert.equal(came(events).length, 1);
  const [a1, a2, , d2] = battle.squads;
  assert.deepEqual([a1?.health, a2?.health], [20, 15]);
  assert.deepEqual([d2?.id, d2?.side, d2?.health], ["d2.1", "defender", 20]);
  assert.deepEqual(battle.waves?.coming, [third]);
  assert.deepEqual(battle.orders, { attacker: 1, defender: 0 });
});

test("whoever has just come waits for the next round", () => {
  const { battle } = play(start({ d1: { health: 1 } }), strike);
  assert.equal(battle.active, "a2");
  assert.equal(battle.squads.find(({ id }) => id === "d2.1")?.acted, true);
});

test("after some rounds the next one comes in any case, but then there is no rest", () => {
  const { battle } = start({ a2: { health: 10 } });
  assert.ok(battle);
  assert.equal(nextWave(rules, { ...battle, round: 3 }, true), null);
  assert.equal(nextWave(rules, { ...battle, round: 4 }, false), null);
  const late = nextWave(rules, { ...battle, round: 4 }, true);
  assert.deepEqual(
    late?.events.map(({ type }) => type),
    ["waveCame"],
  );
  assert.equal(late?.battle.waves?.since, 4);
  assert.deepEqual(late?.battle.orders, battle.orders);
  assert.equal(late?.battle.squads.find(({ id }) => id === "a2")?.health, 10);
});

test("the battle is won with the last wave, and lost whenever nobody is left", () => {
  const won = play(start({ d1: { health: 1 } }, { coming: [] }), strike);
  assert.equal(won.battle.winner, "attacker");
  const { battle } = start({ a1: { health: 0 }, a2: { health: 0 } });
  assert.ok(battle);
  assert.equal(nextWave(rules, battle, true), null);
});

test("nobody comes where somebody stands already", () => {
  const everywhere = [0, 1, 2, 3, 4].flatMap((row) => [3, 4].map((column) => ({ column, row })));
  const { battle } = start({}, { every: 1 });
  assert.ok(battle);
  const [one] = battle.squads;
  assert.ok(one);
  const crowd = everywhere.map(({ column, row }, index): Squad => {
    return { ...one, id: `x${index}`, hex: fromOffset(column, row) };
  });
  const full = { ...battle, round: 2, squads: [...battle.squads, ...crowd] };
  const next = nextWave(rules, full, true);
  assert.ok(next);
  const standing = next.battle.squads.filter(({ health }) => health > 0).map(({ hex }) => hexKey(hex));
  assert.equal(new Set(standing).size, standing.length);
  assert.equal(standing.length, full.squads.length + 1);
});

test("whoever knows that help is coming does not give up", () => {
  const alone = start({ d1: { health: 1 } });
  assert.ok(alone.battle);
  const late = { ...alone.battle, round: 3, active: "d1" };
  assert.equal(givesUp(rules, { ...late, waves: null }), true);
  assert.equal(givesUp(rules, late), false);
});
