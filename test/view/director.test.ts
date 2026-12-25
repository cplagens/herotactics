import assert from "node:assert/strict";
import { test } from "node:test";
import { activeFaction, apply, legalCommands } from "../../src/core/apply.ts";
import type { BattleState } from "../../src/core/battle/state.ts";
import { type BattleEvent, battleEvents } from "../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import { createRng, seedRng } from "../../src/core/rng.ts";
import type { GameState } from "../../src/core/state.ts";
import type { SessionUpdate } from "../../src/session/session.ts";
import { afterEvent } from "../../src/view/after.ts";
import {
  beatsOf,
  type Frame,
  flagOf,
  frameOf,
  IMPACT,
  lengthOf,
  passedAt,
  timeAt,
} from "../../src/view/beats.ts";
import { createDirector, type Speed } from "../../src/view/director.ts";
import { spotOf } from "../../src/view/hexLayout.ts";
import { at, battleOf, play, rules } from "../fixtures/battle.ts";

const viewOf = (state: GameState): SessionUpdate["view"] => ({
  viewer: "amber",
  state,
  active: activeFaction(state),
  legal: [],
  attitudes: {},
  standIn: false,
  canUndo: false,
});

function battleIn(state: GameState): BattleState {
  assert.ok(state.battle);
  return state.battle;
}

/** A director with a list of all it reports. */
function stage(start: GameState, speed: Speed = 1) {
  const told: BattleEvent["type"][] = [];
  const shown: SessionUpdate[] = [];
  const frames: Frame[] = [];
  const heard: BattleEvent["type"][] = [];
  const director = createDirector(viewOf(start), {
    speed,
    onEvents: (events) => told.push(...events.map(({ type }) => type)),
    onFrame: (frame) => frames.push(frame),
    onBeat: ({ events }) => heard.push(...events.map(({ type }) => type)),
    onShown: (update) => shown.push(update),
  });
  return { director, told, shown, frames, heard };
}

const duel = () => battleOf([at("welder", 1, 2)], [at("welder", 2, 2)]);
const attack = { type: "attack", squad: "a1", target: "d1" } as const;

// What the board shows of a battle; the rest does not need to be right before the next view arrives
const visible = ({ board, barriers, obstacles, fires, squads, round, active, winner }: BattleState) => ({
  board,
  barriers,
  obstacles,
  fires,
  round,
  active,
  winner,
  squads: squads.map(({ id, hex, health, shield, poison, power }) => ({
    id,
    hex,
    health,
    shield,
    poison,
    power,
  })),
});

test("played events end where the rules end, in whole battles with every unit", () => {
  const units = [...rules.units, ...rules.heroes].map(({ id }) => id);
  const seen = new Set<string>();
  for (let seed = 0; seed < 120; seed++) {
    const rng = createRng(seedRng(seed, "game"));
    const unit = (offset: number) => units[(seed + offset) % units.length] as string;
    const start = battleOf([at(unit(0), 0, 2), at(unit(1), 1, 2)], [at(unit(2), 3, 2), at(unit(3), 4, 2)]);
    const obstacles = { [hexKey(fromOffset(1, 0))]: "drum", [hexKey(fromOffset(3, 4))]: "canister" };
    let state = { ...start, battle: { ...battleIn(start), obstacles } } as typeof start;
    for (let step = 0; step < 60 && !battleIn(state).winner; step++) {
      const legal = legalCommands(rules, state, activeFaction(state) ?? "");
      // Moves are most of the list: every other time something else, if there is anything
      const deeds = legal.filter(({ type }) => type !== "moveSquad" && type !== "endTurn");
      const choice = step % 2 === 0 && deeds.length > 0 ? deeds : legal;
      const command = choice[rng.int(choice.length)];
      assert.ok(command);
      const result = apply(rules, state, command);
      assert.ok(result.ok);
      for (const { type } of result.events) seen.add(type);
      const played = battleEvents(result.events).reduce(afterEvent, battleIn(state));
      assert.deepEqual(visible(played), visible(battleIn(result.state)));
      state = result.state;
    }
  }
  for (const type of [
    "squadHit",
    "squadShoved",
    "areaStruck",
    "poisonHurt",
    "squadHealed",
    "spellCast",
    "barrierRaised",
    "barriersFell",
    "obstacleRolled",
    "obstacleBurst",
    "fireSpread",
    "firesOut",
  ]) {
    assert.ok(seen.has(type), `${type} never happened`);
  }
});

test("a move runs through every hex of its way", () => {
  const start = battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]);
  const { events } = play(start, { type: "moveSquad", squad: "a1", to: fromOffset(2, 2) });
  const [beat] = beatsOf(battleIn(start), events);
  assert.ok(beat);
  assert.deepEqual(frameOf(beat, 0).squads.get("a1")?.at, spotOf(fromOffset(0, 2)));
  assert.deepEqual(frameOf(beat, 0.5).squads.get("a1")?.at, spotOf(fromOffset(1, 2)));
  assert.deepEqual(frameOf(beat, 1).squads.get("a1")?.at, spotOf(fromOffset(2, 2), 1));
});

test("health changes when the blow lands, and whoever is routed fades", () => {
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { d1: { health: 1 } });
  const [beat] = beatsOf(battleIn(start), play(start, attack).events);
  assert.ok(beat);
  assert.deepEqual(
    beat.events.map(({ type }) => type),
    ["squadHit", "squadRouted"],
  );
  const health = (time: number) => frameOf(beat, time).battle.squads.find(({ id }) => id === "d1")?.health;
  assert.deepEqual([health(0), health(0.5)], [1, 0]);
  assert.equal(frameOf(beat, 0.5).squads.get("d1")?.alpha, 1);
  assert.equal(frameOf(beat, 1).squads.get("d1")?.alpha, 0);
});

test("everything stands still when a blow lands, longest at the one that decides the battle", () => {
  const beatOf = (health: number, more = false) => {
    const others = more ? [at("welder", 4, 4)] : [];
    const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2), ...others], { d1: { health } });
    const [beat] = beatsOf(battleIn(start), play(start, attack).events);
    assert.ok(beat);
    return beat;
  };
  const [light, heavy, last] = [beatOf(20), beatOf(1, true), beatOf(1)];
  assert.deepEqual([light.decides, heavy.decides, last.decides], [false, false, true]);
  assert.ok(0 < light.hold && light.hold < heavy.hold && heavy.hold < last.hold);
  const lands = IMPACT * last.duration;
  assert.equal(timeAt(last, 0), 0);
  assert.equal(timeAt(last, lands + last.hold / 2), IMPACT);
  assert.ok(timeAt(last, lands + last.hold + 1) > IMPACT);
  assert.equal(timeAt(last, lengthOf(last)), 1);
  // Sounds follow the same clock
  assert.equal(timeAt(last, passedAt(last, 0.8)), 0.8);
});

test("whoever strikes looks at its target, and whoever is routed falls", () => {
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { d1: { health: 1 } });
  const [beat] = beatsOf(battleIn(start), play(start, attack).events);
  assert.ok(beat);
  const acts = (time: number) => frameOf(beat, time).acts;
  assert.equal(acts(0.1).get("a1")?.clip, "strike");
  const { x, y } = spotOf(fromOffset(2, 2));
  assert.deepEqual([acts(0.1).get("a1")?.towards?.x, acts(0.1).get("a1")?.towards?.y], [x, y]);
  assert.deepEqual([acts(0.9).get("d1")?.clip, acts(1).get("d1")?.time], ["fall", 1]);
});

test("whoever is pushed into a chasm drops out of sight instead of falling over", () => {
  const start = battleOf([at("winch", 1, 2)], [at("welder", 2, 2), at("welder", 4, 4)]);
  const place = hexKey(fromOffset(3, 2));
  const field = battleIn(start).board[place];
  assert.ok(field);
  const board = { ...battleIn(start).board, [place]: { ...field, terrain: "shaft" } };
  const deep = { ...start, battle: { ...battleIn(start), board } };
  const { events } = play(deep, { type: "useAbility", squad: "a1", ability: 1, target: fromOffset(2, 2) });
  const fall = beatsOf(battleIn(deep), events).find((beat) =>
    beat.events.some(({ type }) => type === "squadFell"),
  );
  assert.ok(fall);
  const height = (time: number) => frameOf(fall, time).squads.get("d1")?.at.height ?? 0;
  assert.ok(height(1) < height(0.5) && height(0.5) < height(0) && height(1) < -10);
  assert.notEqual(frameOf(fall, 1).acts.get("d1")?.clip, "fall");
});

test("whoever gives up raises the white flag and keeps it, and nobody else", () => {
  const start = battleOf([at("welder", 0, 2)], [at("welder", 4, 2), at("medic", 4, 4)]);
  const second = { ...start, battle: { ...battleIn(start), round: 2, active: "d1" } };
  const { battle, events } = play(second, { type: "retreat", squad: "d1" });
  const [beat] = beatsOf(battleIn(second), events);
  assert.ok(beat);
  const flags = (state: BattleState, frame: Frame | null) =>
    state.squads.map((squad) => flagOf(state, frame, squad));
  assert.deepEqual(flags(beat.before, frameOf(beat, 0)), [0, 0, 0]);
  assert.deepEqual(flags(beat.before, frameOf(beat, 0.3)), [0, 1, 1]);
  assert.deepEqual(flags(battle, null), [0, 1, 1]);
  const { battle: fought } = play(
    battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { d1: { health: 1 } }),
    attack,
  );
  assert.deepEqual(flags(fought, null), [0, 0]);
});

test("updates wait for each other, and the view comes after its events", () => {
  const start = duel();
  const first = play(start, attack);
  const second = play(first.state, { type: "endTurn", squad: "d1" });
  const { director, told, shown } = stage(start);
  director.add({ events: first.events, view: viewOf(first.state) });
  director.add({ events: second.events, view: viewOf(second.state) });
  assert.deepEqual([told, shown.length, director.playing()], [["squadHit"], 0, true]);
  for (let tick = 0; tick < 100; tick++) director.tick(50);
  assert.deepEqual(
    told,
    [...first.events, ...second.events].map(({ type }) => type),
  );
  assert.deepEqual(
    shown.map(({ view }) => view.state),
    [first.state, second.state],
  );
  assert.equal(director.playing(), false);
});

test("skipping leaves out no event and no view", () => {
  const start = duel();
  const { state, events } = play(start, attack);
  const { director, told, shown, frames } = stage(start);
  director.add({ events, view: viewOf(state) });
  director.add({ events: [], view: { ...viewOf(state), viewer: "violet" } });
  const before = frames.length;
  director.skip();
  assert.deepEqual(
    told,
    events.map(({ type }) => type),
  );
  assert.deepEqual(
    shown.map(({ view }) => view.viewer),
    ["amber", "violet"],
  );
  assert.deepEqual([frames.length, director.playing()], [before, false]);
});

test("double speed takes half the time, and off takes none", () => {
  const start = duel();
  const { state, events } = play(start, attack);
  const ticks = (speed: Speed) => {
    const { director } = stage(start, speed);
    director.add({ events, view: viewOf(state) });
    let count = 0;
    for (; director.playing(); count++) director.tick(5);
    return count;
  };
  assert.equal(ticks(1), 2 * ticks(2));
  assert.equal(ticks(0), 0);
});

test("switching animations off in the middle shows the end at once", () => {
  const start = duel();
  const { state, events } = play(start, attack);
  const { director, shown } = stage(start);
  director.add({ events, view: viewOf(state) });
  director.setSpeed(0);
  assert.deepEqual([shown.length, director.playing()], [1, false]);
});

test("only what is really played is heard", () => {
  const start = duel();
  const result = apply(rules, start, attack);
  assert.ok(result.ok);
  const update = { view: viewOf(result.state), events: result.events };
  const loud = stage(start);
  loud.director.add(update);
  assert.deepEqual(loud.heard, ["squadHit"]);
  loud.director.skip();
  assert.deepEqual(loud.heard, ["squadHit"]);
  const quiet = stage(start, 0);
  quiet.director.add(update);
  assert.deepEqual(quiet.heard, []);
});
