// Currents (GAME_DESIGN §6). Of `mini`: a belt carries 2 hexes to the east, a return belt 2 to the west. The winch pushes 2
// hexes far, and everything happens in one row.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findSquad } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { Field } from "../../../src/core/map.ts";
import { at, battleOf, type Ground, play, rules } from "../../fixtures/battle.ts";

/** One row, a letter for each hex: d deck, > belt, < return belt, s shaft, w wires. */
function lane(letters: string): Ground {
  const kinds: Record<string, string> = { ">": "belt", "<": "return-belt", s: "shaft", w: "wires" };
  const fields = [...letters].map((letter, column): Field => {
    return { hex: fromOffset(column, 0), terrain: kinds[letter] ?? "deck", height: 0 };
  });
  return {
    ...{ rules, attacker: "amber", defender: "violet" },
    board: new Map(fields.map((field) => [hexKey(field.hex), field])),
  };
}
const end = { type: "endTurn", squad: "a1" } as const;
const go = (column: number) => ({ type: "moveSquad", squad: "a1", to: fromOffset(column, 0) }) as const;
const push = { type: "useAbility", squad: "a1", ability: 1, target: fromOffset(1, 0) } as const;
const walker = (letters: string, column = 0, foe = letters.length - 1) =>
  battleOf([at("welder", column, 0)], [at("welder", foe, 0)], {}, lane(letters));
const columnOf = (battle: ReturnType<typeof play>["battle"], id: string) => findSquad(battle, id)?.hex.q;

test("whoever ends a turn in a current is taken along, but not before", () => {
  const start = walker("dd>ddddd");
  const moved = play(start, go(2));
  assert.equal(columnOf(moved.battle, "a1"), 2);
  const { battle, events } = play(moved.state, end);
  assert.equal(columnOf(battle, "a1"), 4);
  assert.deepEqual(events[0], {
    ...{ type: "squadCarried", squad: "a1" },
    path: [2, 3, 4].map((column) => fromOffset(column, 0)),
  });
});

test("passing through does nothing, and somebody in the way stops it", () => {
  assert.equal(columnOf(play(walker("d>dddddd"), go(3), end).battle, "a1"), 3);
  assert.equal(columnOf(play(walker("dd>ddddd", 2, 4), end).battle, "a1"), 3);
  assert.equal(columnOf(play(walker("dd>ddddd", 2, 3), end).battle, "a1"), 2);
});

test("whoever waits is not taken along yet", () => {
  assert.equal(columnOf(play(walker("dd>ddddd", 2), { type: "wait", squad: "a1" }).battle, "a1"), 2);
});

test("it leads into whatever lies there", () => {
  assert.equal(findSquad(play(walker("dd>sdddd", 2), end).battle, "a1")?.health, 0);
  assert.equal(findSquad(play(walker("dd>dwddd", 2), end).battle, "a1")?.health, 16);
});

test("two currents against each other take somebody along only once", () => {
  assert.equal(columnOf(play(walker("dd>d<ddd", 2), end).battle, "a1"), 4);
});

test("whoever is shoved into a current goes on from there", () => {
  const shoved = (letters: string) => {
    const start = battleOf([at("winch", 0, 0)], [at("welder", 1, 0), at("welder", 8, 0)], {}, lane(letters));
    return play(start, push);
  };
  const { battle, events } = shoved("ddd>ddddd");
  assert.equal(columnOf(battle, "d1"), 5);
  assert.deepEqual(
    events.slice(0, 2).map(({ type }) => type),
    ["squadShoved", "squadCarried"],
  );
  assert.equal(findSquad(shoved("ddd>dsddd").battle, "d1")?.health, 0);
});
