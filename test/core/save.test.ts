import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { apply } from "../../src/core/apply.ts";
import { readSave, SAVE_VERSION, type Save, toSave } from "../../src/core/save.ts";
import type { GameState } from "../../src/core/state.ts";
import mini from "../fixtures/stories/mini/story.ts";
import { act, go, worldOf, yard } from "../fixtures/world.ts";

const stored = (state: GameState): Record<string, unknown> =>
  JSON.parse(JSON.stringify(toSave(mini, state, { from: state, commands: [] })));
const reasonOf = (value: unknown) => {
  const read = readSave(mini, value);
  return read.ok ? null : read.reason;
};
/** Saves of earlier versions, never changed: whoever has one must be able to go on. */
const old = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../fixtures/saves/${name}.json`, import.meta.url), "utf8"));

test("a save comes back as it was, also in the middle of a battle", () => {
  const battle = act(yard(), go(yard(), 0, 5)).state;
  assert.ok(battle.battle);
  for (const state of [yard(), battle]) {
    const read = readSave(mini, stored(state));
    assert.ok(read.ok);
    assert.deepEqual(read.save.state, state);
    assert.ok(read.save.replay);
  }
});

test("says what is wrong with a file", () => {
  const save = stored(yard());
  const { state } = save as { state: GameState };
  assert.equal(reasonOf(null), "noSave");
  assert.equal(reasonOf([save]), "noSave");
  assert.equal(reasonOf({ hello: "world" }), "noSave");
  assert.equal(reasonOf({ ...save, story: "other" }), "otherStory");
  assert.equal(reasonOf({ ...save, saveVersion: SAVE_VERSION + 1 }), "newer");
  assert.equal(reasonOf({ ...save, saveVersion: "1" }), "damaged");
  assert.equal(reasonOf({ ...save, state: null }), "damaged");
  assert.equal(
    reasonOf({ ...save, state: { ...state, world: { ...state.world, id: "atlantis" } } }),
    "damaged",
  );
  assert.equal(reasonOf({ ...save, state: { ...state, world: { ...state.world, heroes: 7 } } }), "damaged");
  assert.equal(reasonOf({ ...save, state: { ...state, world: null } }), "damaged");
});

for (const version of Array.from({ length: SAVE_VERSION }, (_, index) => index + 1)) {
  test(`a save of version ${version} can still be played`, () => {
    const read = readSave(mini, old(`v${version}`));
    assert.ok(read.ok, read.ok ? "" : read.reason);
    let { state } = read.save;
    assert.equal(read.save.saveVersion, SAVE_VERSION);
    const { day } = worldOf(state);
    // Two factions play: a day for each of them, twice
    for (let index = 0; index < 4; index++) {
      const result = apply(mini, state, { type: "endDay" });
      assert.ok(result.ok);
      state = result.state;
    }
    assert.equal(worldOf(state).day, day + 2);
  });
}

test("guards of older saves do not keep up", () => {
  const read = readSave(mini, old("v3"));
  assert.ok(read.ok);
  const { guards, remembered } = worldOf(read.save.state);
  const known = Object.values(remembered).flatMap((memory) => memory.guards);
  assert.ok([...guards, ...known].every(({ match }) => match === 0));
});

test("a battle of an older save has no barriers yet", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { barriers: _, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 6, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.deepEqual(read.save.state.battle?.barriers, {});
});

test("a battle of an older save has no obstacles yet", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { obstacles: _, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 7, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.deepEqual(read.save.state.battle?.obstacles, {});
});

test("nothing burns yet in a battle of an older save", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { fires: _, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 8, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.deepEqual(read.save.state.battle?.fires, {});
});

test("nobody has set a trap yet in a battle of an older save", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { traps: _, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 9, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.deepEqual(read.save.state.battle?.traps, {});
});

test("a battle of an older save is only about routing everybody, and its edge stays", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { goal: _, closing: __, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 10, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.equal(read.save.state.battle?.goal, null);
  assert.equal(read.save.state.battle?.closing, null);
});

test("nobody has taken anything yet in a battle of an older save, and there are neither orders nor waves", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { spoils: _, orders: __, waves: ___, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 11, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.deepEqual(read.save.state.battle?.spoils, { attacker: {}, defender: {} });
  assert.deepEqual(read.save.state.battle?.orders, { attacker: 0, defender: 0 });
  assert.equal(read.save.state.battle?.waves, null);
});

test("in a battle of an older save each side has the first order of its faction", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { calls: _, deadline: __, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 12, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.deepEqual(read.save.state.battle?.calls, { attacker: null, defender: null });
  // And as long as it takes
  assert.equal(read.save.state.battle?.deadline, null);
});

test("nothing falls from the sky in a battle of an older save, and there are no captains", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { strikes: _, captains: __, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 13, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.equal(read.save.state.battle?.strikes, null);
  assert.equal(read.save.state.battle?.captains, null);
});

test("no ground changes by itself in a battle of an older save", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { rhythm: _, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 14, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.equal(read.save.state.battle?.rhythm, null);
});

test("it is calm in a battle of an older save, and everybody is there", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { wind: _, reserves: __, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 15, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.equal(read.save.state.battle?.wind, null);
  assert.equal(read.save.state.battle?.reserves, null);
});

test("no mist lies over a battle of an older save", () => {
  const save = stored(act(yard(), go(yard(), 0, 5)).state) as { state: { battle: Record<string, unknown> } };
  const { mist: _, ...battle } = save.state.battle;
  const read = readSave(mini, { ...save, saveVersion: 16, state: { ...save.state, battle } });
  assert.ok(read.ok);
  assert.equal(read.save.state.battle?.mist, null);
});

test("the newest stored save has the shape of today: a change of it needs a new version", () => {
  const today = shapeOf(old(`v${SAVE_VERSION}`));
  const { state } = old(`v${SAVE_VERSION}`) as Save;
  const read = readSave(mini, toSave(mini, state, null));
  assert.ok(read.ok);
  const fresh = shapeOf(toSave(mini, yard(), null));
  const missing = [...fresh].filter((path) => !today.has(path));
  assert.deepEqual(missing, []);
});

/** Every path in a save, places in lists and names in records of the story left out as far as they are ids. */
function shapeOf(value: unknown, path = ""): Set<string> {
  const paths = new Set<string>([path]);
  if (typeof value !== "object" || value === null) return paths;
  for (const [key, child] of Object.entries(value)) {
    for (const found of shapeOf(child, `${path}.${Array.isArray(value) ? "*" : key}`)) paths.add(found);
  }
  return paths;
}
