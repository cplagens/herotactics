// What an army can take between two waves (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseBattleCommand } from "../../../src/ai/battle/choose.ts";
import { SKILLS } from "../../../src/ai/battle/skill.ts";
import { apply } from "../../../src/core/apply.ts";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import { type BattleState, isStanding, type Squad, type Waves } from "../../../src/core/battle/state.ts";
import { battleEvents, type Command } from "../../../src/core/commands.ts";
import { hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, rules } from "../../fixtures/battle.ts";

const ALL = ["tin-coat", "oil", "spare-parts", "siren", "found-clamp"];
const waves: Waves = {
  ...{ all: 3, every: 9, since: 1, rest: 1, orders: 1 },
  ...{ boons: [["oil"], ["siren"]], offer: ALL },
  coming: [[{ id: "d2.1", unit: "welder" }], [{ id: "d3.1", unit: "slinger" }]],
};

/** a1 stands beside d1, and it is the turn of a1. */
function start(change: Readonly<Record<string, Partial<Squad>>> = {}, more: Partial<Waves> = {}) {
  const state = battleOf([at("welder", 1, 2), at("welder", 0, 4)], [at("welder", 2, 2)], change);
  assert.ok(state.battle);
  return { ...state, battle: { ...state.battle, active: "a1", waves: { ...waves, ...more } } };
}
function play(state: GameState & { battle: BattleState }, command: Command) {
  const result = apply(rules, state, command);
  assert.ok(result.ok, result.ok ? "" : result.reason);
  const { battle } = result.state;
  assert.ok(battle);
  const events = battleEvents(result.events);
  const shown = events.reduce(afterEvent, state.battle);
  // The display works everything out from the events, except for whose turn is over
  const seen = ({ squads, orders, waves }: BattleState) => [
    squads.map(({ acted: _, ...squad }) => squad),
    orders,
    waves,
  ];
  assert.deepEqual(seen(shown), seen(battle));
  return { battle, events };
}
const take = (boon: string): Command => ({ type: "takeBoon", squad: "a1", boon });
const offered = (battle: BattleState) =>
  legalBattleCommands(rules, battle).flatMap((command) => (command.type === "takeBoon" ? command.boon : []));

test("one of those on offer, once, and the turn goes on", () => {
  const { battle } = play(start(), take("siren"));
  assert.equal(battle.active, "a1");
  assert.deepEqual(battle.orders, { attacker: start().battle.orders.attacker + 1, defender: 0 });
  assert.deepEqual(battle.waves?.offer, []);
  assert.deepEqual(offered(battle), []);
});

test("only what has an effect can be taken", () => {
  assert.deepEqual(offered(start().battle), ["tin-coat", "siren", "found-clamp"]);
  const hurt = start({ a1: { health: 5 }, a2: { health: 0 } });
  assert.deepEqual(offered(hurt.battle), ALL);
  assert.deepEqual(offered(start({}, { offer: ["oil"] }).battle), []);
  const refused = apply(rules, start({}, { offer: ["siren"] }), take("tin-coat"));
  assert.equal(refused.ok ? null : refused.reason, "noTarget");
});

test("shields and health for everybody who stands", () => {
  const shielded = play(start({ a2: { shield: 9 } }), take("tin-coat")).battle;
  assert.deepEqual(
    shielded.squads.map(({ shield }) => shield),
    [6, 9, 0],
  );
  const healed = play(start({ a1: { health: 5 }, a2: { health: 15 } }), take("oil")).battle;
  assert.deepEqual(
    healed.squads.map(({ health }) => health),
    [15, 20, 20],
  );
});

test("the strongest who has fallen comes back beside whose turn it is, and waits for the next round", () => {
  const { battle } = play(start({ a2: { health: 0 } }), take("spare-parts"));
  const [, back] = battle.squads;
  assert.deepEqual([back?.health, back?.acted], [10, true]);
  const places = battle.squads.filter(isStanding).map(({ hex }) => hexKey(hex));
  assert.equal(new Set(places).size, 3);
});

test("a piece to carry goes to whose turn it is, unless it carries something already", () => {
  const { battle } = play(start(), take("found-clamp"));
  assert.equal(battle.squads[0]?.unit, "welder+clamp");
  assert.ok(!offered(start({ a1: { unit: "welder+coil" } }).battle).includes("found-clamp"));
});

test("a new offer comes with each cleared field, instead of the last one", () => {
  const strike: Command = { type: "attack", squad: "a1", target: "d1" };
  const { battle } = play(start({ d1: { health: 1 } }), strike);
  assert.deepEqual([battle.waves?.offer, battle.waves?.boons], [["oil"], [["siren"]]]);
});

test("the enemy gets nothing, and the AI takes something at once", () => {
  const theirs = start().battle;
  assert.deepEqual(offered({ ...theirs, active: "d1" }), []);
  const { battle, random } = start({ a1: { health: 4 }, a2: { health: 4 } }, { offer: ["siren", "oil"] });
  // 20 of health are less than one more order
  assert.deepEqual(chooseBattleCommand(rules, battle, SKILLS.normal, random), take("siren"));
  const coat = { ...battle, waves: { ...waves, offer: ["tin-coat", "oil"] } };
  assert.deepEqual(chooseBattleCommand(rules, coat, SKILLS.normal, random), take("oil"));
});
