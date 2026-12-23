// Slingers (amber, a1) act before welders (violet, d1): initiative 10 against 8.
import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import { playWorld } from "../../src/ai/strategy/play.ts";
import { legalCommands } from "../../src/core/apply.ts";
import type { BattleCommand } from "../../src/core/commands.ts";
import type { Controller, GameState } from "../../src/core/state.ts";
import { type ChooseCommand, localSession } from "../../src/session/local.ts";
import type { SessionUpdate } from "../../src/session/session.ts";
import { at, battleOf, play, rules } from "../fixtures/battle.ts";
import { go, yard } from "../fixtures/world.ts";

const end = (squad: string): BattleCommand => ({ type: "endTurn", squad });
const passes: ChooseCommand = async (view) => end(view.battle?.active ?? "");

function open(
  amber: Controller,
  violet: Controller,
  options: { ai?: ChooseCommand; state?: GameState } = {},
) {
  const state = options.state ?? battleOf([at("slinger", 0, 2)], [at("welder", 4, 2)]);
  const errors: unknown[] = [];
  const updates: SessionUpdate[] = [];
  const session = localSession({
    rules,
    state: { ...state, controllers: { amber, violet } },
    ai: options.ai ?? passes,
    onError: (error) => errors.push(error),
  });
  session.subscribe((update) => updates.push(update));
  return { session, updates, errors };
}
const steps = (updates: readonly SessionUpdate[]) =>
  updates.map(({ events, view }) => [view.viewer, view.active, ...events.map(({ type }) => type)]);

test("a command goes through, the AI answers, then it is the player's turn again", async () => {
  const { session, updates, errors } = open("human", "ai");
  session.start();
  assert.deepEqual(await session.send(end("a1")), { ok: true });
  await settle();
  assert.deepEqual(steps(updates), [
    ["amber", "violet", "squadDefended", "turnStarted"],
    ["amber", "amber", "squadDefended", "roundStarted", "turnStarted"],
  ]);
  assert.deepEqual(updates[0]?.view.legal, []);
  assert.ok(session.view().legal.length > 0);
  assert.deepEqual(errors, []);
});

test("the AI waits for the start, even if it has the first turn", async () => {
  const { session, updates } = open("ai", "human");
  await settle();
  assert.equal(updates.length, 0);
  session.start();
  session.start();
  await settle();
  assert.deepEqual(steps(updates), [["violet", "violet", "squadDefended", "turnStarted"]]);
});

test("two people on one device: the change of the viewer is an update of its own", async () => {
  const { session, updates } = open("human", "human");
  session.start();
  await session.send(end("a1"));
  assert.deepEqual(steps(updates), [
    ["amber", "violet", "squadDefended", "turnStarted"],
    ["violet", "violet"],
  ]);
  assert.deepEqual(await session.send(end("d1")), { ok: true });
  assert.equal(session.view().viewer, "amber");
});

test("refused: a broken rule, and any command while the AI thinks", async () => {
  const { session, updates } = open("human", "ai", { ai: () => new Promise(() => {}) });
  session.start();
  assert.deepEqual(await session.send(end("d1")), { ok: false, reason: "notActive" });
  assert.equal(updates.length, 0);
  await session.send(end("a1"));
  assert.deepEqual(await session.send(end("d1")), { ok: false, reason: "notYourTurn" });
  assert.deepEqual(session.preview(end("d1")), { ok: false, reason: "notYourTurn" });
  assert.equal(updates.length, 1);
});

test("the preview is what then happens, and changes nothing", async () => {
  const { session, updates } = open("human", "ai", {
    state: battleOf([at("slinger", 1, 2)], [at("welder", 4, 2)]),
  });
  const before = session.view();
  const attack: BattleCommand = { type: "attack", squad: "a1", target: "d1" };
  const preview = session.preview(attack);
  assert.ok(preview.ok);
  assert.deepEqual(session.view(), before);
  await session.send(attack);
  // Without luck. What follows on its own, such as the next turn, is not foreseen
  const events = updates[0]?.events.filter(({ type }) => type !== "turnStarted");
  assert.deepEqual(
    preview.events.map(({ event }) => event),
    events,
  );
  assert.ok(preview.events.every(({ certain }) => certain));
  assert.deepEqual(updates[0]?.view.state.battle, preview.state.battle);
});

test("a move can be taken back until the squad does something else", async () => {
  const { session, updates } = open("human", "ai", { ai: () => new Promise(() => {}) });
  session.start();
  const before = session.view();
  assert.equal(before.canUndo, false);
  assert.equal(await session.undo(), false);

  const move = before.legal.find(({ type }) => type === "moveSquad");
  assert.ok(move);
  await session.send(move);
  assert.equal(session.view().canUndo, true);
  // A refused command does not cost the chance
  assert.equal((await session.send(move)).ok, false);
  assert.equal(await session.undo(), true);
  assert.deepEqual(session.view(), before);
  assert.deepEqual(updates.at(-1), { events: [], view: before, undone: true });
  assert.equal(await session.undo(), false);

  await session.send(move);
  await session.send(end("a1"));
  assert.equal(session.view().canUndo, false);
  assert.equal(await session.undo(), false);
});

test("an attack cannot be taken back, nor can the next person undo the turn before", async () => {
  const { session } = open("human", "human", {
    state: battleOf([at("slinger", 1, 2)], [at("welder", 4, 2)]),
  });
  await session.send({ type: "attack", squad: "a1", target: "d1" });
  assert.equal(session.view().viewer, "violet");
  assert.equal(session.view().canUndo, false);
  assert.equal(await session.undo(), false);
});

test("the move of an AI cannot be taken back", async () => {
  const { session, updates } = open("ai", "human", {
    ai: async (view, faction) =>
      legalCommands(rules, view, faction).find(({ type }) => type === "moveSquad") ?? end("a1"),
  });
  session.start();
  await settle();
  assert.equal(updates[0]?.events[0]?.type, "squadMoved");
  assert.ok(updates.every(({ view }) => !view.canUndo));
});

test("after the battle nobody is active and the reason says why", async () => {
  const won = play(battleOf([at("slinger", 1, 2)], [at("welder", 4, 2)], { d1: { health: 1 } }), {
    type: "attack",
    squad: "a1",
    target: "d1",
  });
  const { session, updates } = open("human", "ai", { state: won.state });
  session.start();
  await settle();
  assert.equal(session.view().active, null);
  assert.deepEqual(session.view().legal, []);
  assert.deepEqual(await session.send(end("a1")), { ok: false, reason: "battleOver" });
  assert.equal(updates.length, 0);
});

test("an AI that breaks the rules or fails is reported", async () => {
  for (const ai of [async () => end("a1"), async () => Promise.reject(new Error("worker gone"))]) {
    const { session, updates, errors } = open("human", "ai", { ai });
    session.start();
    await session.send(end("a1"));
    await settle();
    assert.equal(updates.length, 1);
    assert.equal(errors.length, 1);
  }
});

test("a listener may send at once: everyone still gets the updates in order", async () => {
  const { session } = open("human", "human");
  const seen: SessionUpdate[] = [];
  session.subscribe(({ view }) => {
    if (view.viewer === "violet" && view.active === "violet") void session.send(end("d1"));
  });
  session.subscribe((update) => seen.push(update));
  await session.send(end("a1"));
  await settle();
  assert.deepEqual(
    seen.map(({ view }) => view.viewer),
    ["amber", "violet", "violet", "amber"],
  );
});

test("without humans one watches and cannot interfere; closing stops the AIs", async () => {
  let turns = 0;
  const { session, updates, errors } = open("ai", "ai", {
    ai: async (view, faction) => {
      turns += 1;
      if (turns === 5) session.close();
      return passes(view, faction);
    },
  });
  assert.deepEqual(session.view().legal, []);
  assert.deepEqual(await session.send(end("a1")), { ok: false, reason: "notYourTurn" });
  session.start();
  await settle();
  assert.equal(turns, 5);
  assert.equal(updates.length, 4);
  assert.deepEqual(errors, []);
  await assert.rejects(session.send(end("a1")));
});

test("on the world map factions take turns, and only scouts tell what the others do", async () => {
  const updates: SessionUpdate[] = [];
  const session = localSession({
    rules,
    state: yard({ amber: "human", violet: "ai" }),
    ai: async () => ({ type: "endDay" }),
    onError: (error) => assert.fail(String(error)),
  });
  session.subscribe((update) => updates.push(update));
  session.start();
  assert.deepEqual(await session.send({ type: "endDay" }), { ok: true });
  await settle();
  assert.deepEqual(steps(updates), [
    ["amber", "violet"],
    ["amber", "amber", "dayStarted", "supplied", "armyReported"],
  ]);
  assert.deepEqual(
    updates.map(({ view }) => view.state.world?.heroes.length),
    [1, 1],
  );
});

test("a battle on the world map: the AI plays the guards, and who began it goes back to the map", async () => {
  const updates: SessionUpdate[] = [];
  const session = localSession({
    rules,
    state: yard(),
    ai: async (view, faction) => {
      const [first] = legalCommands(rules, view, faction).filter(({ type }) => type === "endTurn");
      assert.ok(first);
      return first;
    },
    onError: (error) => assert.fail(String(error)),
  });
  session.subscribe((update) => updates.push(update));
  session.start();
  assert.deepEqual(await session.send(go(yard(), 0, 5)), { ok: true });
  assert.equal(session.view().canUndo, false);
  for (let turn = 0; turn < 40 && !session.view().state.battle?.winner; turn++) {
    await settle();
    const { legal } = session.view();
    const command =
      legal.find(({ type }) => type === "retreat") ?? legal.find(({ type }) => type === "endTurn");
    if (command) assert.deepEqual(await session.send(command), { ok: true });
  }
  assert.deepEqual([session.view().active, session.view().legal], ["amber", [{ type: "closeBattle" }]]);
  assert.deepEqual(await session.send({ type: "closeBattle" }), { ok: true });
  assert.equal(session.view().state.battle, null);
  assert.ok(session.view().legal.some(({ type }) => type === "endDay"));
  assert.ok(updates.every(({ view }) => view.viewer === "amber"));
});

test("a quick battle: the AI plays for everyone, and nobody is told before it is decided", async () => {
  const updates: SessionUpdate[] = [];
  const asked = new Set<string>();
  let steps = 0;
  const session = localSession({
    rules,
    state: yard(),
    ai: async (view, faction) => {
      // It plays as if there were no people, or its level would depend on them
      asked.add(`${faction} ${Object.values(view.controllers).join()}`);
      const legal = legalCommands(rules, view, faction);
      const gives = legal.find(({ type }) => type === "retreat" && faction === "strays");
      const next = gives ?? legal.find(({ type }) => type === "endTurn");
      assert.ok(next);
      return next;
    },
    onError: (error) => assert.fail(String(error)),
    onStep: () => steps++,
  });
  assert.equal(await session.quick(), false);
  session.subscribe((update) => updates.push(update));
  session.start();
  await session.send(go(yard(), 0, 5));
  const told = updates.length;
  assert.equal(await session.quick(), true);
  assert.deepEqual(await session.send({ type: "endDay" }), { ok: false, reason: "notYourTurn" });
  for (let turn = 0; turn < 80 && !session.view().state.battle?.winner; turn++) await settle();
  assert.equal(session.view().state.battle?.winner, "attacker");
  assert.equal(updates.length, told + 1);
  assert.ok(steps > 5);
  assert.deepEqual([...asked].sort(), ["amber ai", "strays ai"]);
  assert.deepEqual(await session.send({ type: "closeBattle" }), { ok: true });
  assert.ok(session.view().legal.some(({ type }) => type === "endDay"));
});

test("two people on a world map: each hears of what they could have seen once they have the device", async () => {
  const updates: SessionUpdate[] = [];
  const start = yard({ amber: "human", violet: "human" });
  const session = localSession({
    rules,
    state: start,
    ai: () => assert.fail("nobody needs the AI"),
    onError: (error) => assert.fail(String(error)),
  });
  session.subscribe((update) => updates.push(update));
  session.start();
  await session.send({ type: "offerTreaty", to: "violet", kind: "truce" });
  assert.deepEqual(updates.at(-1)?.view.attitudes, {});
  await session.send({ type: "endDay" });
  const [handed] = updates.slice(-1);
  assert.equal(handed?.view.viewer, "violet");
  assert.deepEqual(handed?.events, []);
  assert.deepEqual(
    handed?.missed?.map(({ type }) => type),
    ["treatyOffered", "dayStarted"],
  );
  assert.equal(session.view().canUndo, false);
  await session.send({ type: "endDay" });
  const back = updates.at(-1);
  assert.equal(back?.view.viewer, "amber");
  assert.ok(back?.missed?.some(({ type }) => type === "offerRefused"));
  // Told once
  await session.send({ type: "endDay" });
  assert.ok(!updates.at(-1)?.missed?.some(({ type }) => type === "treatyOffered"));
});

test("time is up: the AI ends the turn of a person, who only watches, and the next one gets the device", async () => {
  const updates: SessionUpdate[] = [];
  const asked: (boolean | undefined)[] = [];
  const session = localSession({
    rules,
    state: yard({ amber: "human", violet: "human" }),
    ai: async (view, _faction, standIn) => {
      asked.push(standIn);
      return playWorld(rules, view, standIn);
    },
    onError: (error) => assert.fail(String(error)),
  });
  session.subscribe((update) => updates.push(update));
  session.start();
  const answers = [session.finishTurn(), session.send({ type: "endDay" }), session.finishTurn()];
  assert.deepEqual(await Promise.all(answers), [true, { ok: false, reason: "notYourTurn" }, false]);
  for (let step = 0; step < 80 && session.view().viewer === "amber"; step++) await settle();
  const { viewer, standIn, legal, canUndo, state } = session.view();
  assert.deepEqual([viewer, standIn, canUndo, state.battle], ["violet", false, false, null]);
  assert.ok(legal.some(({ type }) => type === "endDay"));
  assert.ok(asked.length > 0 && asked.every((one) => one === true));
  assert.ok(updates.slice(0, -2).every(({ view }) => view.standIn && !view.canUndo));
});
