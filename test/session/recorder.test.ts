import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../../src/core/apply.ts";
import type { Command } from "../../src/core/commands.ts";
import type { Save } from "../../src/core/save.ts";
import type { GameState } from "../../src/core/state.ts";
import { createRecorder } from "../../src/session/recorder.ts";
import mini from "../fixtures/stories/mini/story.ts";
import { act, go, worldOf, yard } from "../fixtures/world.ts";

function record(initial = yard()) {
  const saves: [string, Save][] = [];
  const recorder = createRecorder(mini, initial, null, (moment, save) => saves.push([moment, save]));
  return { recorder, saves, moments: () => saves.splice(0).map(([moment]) => moment) };
}
const replayed = ({ replay }: Save): GameState | undefined =>
  replay?.commands.reduce((state, command) => {
    const result = apply(mini, state, command);
    assert.ok(result.ok);
    return result.state;
  }, replay.from);

test("saves the morning, the moment before a battle, and where the game stands", () => {
  const { recorder, saves, moments } = record();
  recorder.begin();
  assert.deepEqual(moments(), ["day", "running"]);
  const walk = go(yard(), 1, 4);
  const near = act(yard(), walk).state;
  recorder.step(near, walk);
  assert.deepEqual(moments(), ["running"]);

  const attack = go(near, 0, 5);
  const battle = act(near, attack).state;
  assert.ok(battle.battle);
  recorder.step(battle, attack);
  assert.deepEqual(saves[0]?.[1].state, near);
  assert.deepEqual(moments(), ["battle", "running"]);
  assert.deepEqual(replayed(recorder.now()), battle);
});

test("a new day begins a new replay, and what was taken back is not in it", () => {
  const { recorder, saves, moments } = record();
  const walk = go(yard(), 1, 3);
  recorder.step(act(yard(), walk).state, walk);
  recorder.step(yard(), null);
  assert.deepEqual(recorder.now().replay?.commands, []);
  const end: Command = { type: "endDay" };
  recorder.step(act(yard(), end).state, end);
  const morning = saves.at(-1)?.[1];
  assert.equal(morning && worldOf(morning.state).day, 2);
  assert.deepEqual(morning?.replay, { from: morning?.state, commands: [] });
  assert.deepEqual(moments().slice(-2), ["day", "running"]);
});

test("the days of others are nothing to go back to", () => {
  const initial = yard({ amber: "human", violet: "ai" });
  const { recorder, moments } = record(initial);
  const end: Command = { type: "endDay" };
  const theirs = act(initial, end).state;
  recorder.step(theirs, end);
  assert.deepEqual(moments(), ["running"]);
  recorder.step(act(theirs, end).state, end);
  assert.deepEqual(moments(), ["day", "running"]);
});

test("a battle that others begin is no moment to go back to", () => {
  const initial = yard({ amber: "ai", violet: "human" });
  const { recorder, moments } = record(initial);
  const attack = go(initial, 0, 5);
  const { state } = act(initial, attack);
  assert.ok(state.battle);
  recorder.step(state, attack);
  assert.deepEqual(moments(), ["running"]);
});
