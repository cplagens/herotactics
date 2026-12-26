// Slippery ground (GAME_DESIGN §6). Of `mini`: grease is slippery. The winch pushes 2 hexes far, a drum rolls 3.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findSquad } from "../../../src/core/battle/state.ts";
import { fromOffset, type Hex, hexKey } from "../../../src/core/hex.ts";
import type { Field } from "../../../src/core/map.ts";
import { at, battleOf, type Ground, play, rules } from "../../fixtures/battle.ts";

/** One row of deck, a letter for each hex: g grease, d deck, # bulkhead, s shaft, w wires. */
function lane(letters: string): Ground {
  const kinds: Record<string, string> = { g: "grease", d: "deck", "#": "bulkhead", s: "shaft", w: "wires" };
  const fields = [...letters].map((letter, column): Field => {
    return { hex: fromOffset(column, 0), terrain: kinds[letter] ?? "deck", height: 0 };
  });
  const board = new Map(fields.map((field) => [hexKey(field.hex), field]));
  return { rules, board, attacker: "amber", defender: "violet" };
}
const push = (target: Hex) => ({ type: "useAbility", squad: "a1", ability: 1, target }) as const;
const shoved = (letters: string, others: readonly ReturnType<typeof at>[] = []) => {
  const start = battleOf([at("winch", 0, 0)], [at("welder", 1, 0), ...others], {}, lane(letters));
  return play(start, push(fromOffset(1, 0)));
};
const column = (letters: string, others: readonly ReturnType<typeof at>[] = []) =>
  findSquad(shoved(letters, others).battle, "d1")?.hex.q;

test("whoever is shoved onto slippery ground slides on until it ends", () => {
  assert.equal(column("dddddddd"), 3);
  assert.equal(column("dddggggd"), 7);
  // The way ends on it with the board
  assert.equal(column("dddggggg"), 7);
  // Only where the shove itself would have ended: grease on the way changes nothing
  assert.equal(column("ddgddddd"), 3);
});

test("something in the way stops it, and a chasm behind the ice is the end", () => {
  assert.equal(column("dddggg#d"), 5);
  assert.equal(column("dddggggd", [at("welder", 6, 0)]), 5);
  assert.equal(findSquad(shoved("dddgggsd", [at("welder", 7, 0)]).battle, "d1")?.health, 0);
  // The ground at the end of the way counts, not what lies before it
  const { events } = shoved("dddggwdd");
  assert.ok(events.some((event) => event.type === "squadHarmed" && event.squad === "d1"));
});

test("a drum rolls on as well", () => {
  const start = battleOf([at("welder", 0, 0)], [at("welder", 9, 0)], {}, lane("ddddggggdd"));
  assert.ok(start.battle);
  const ready = { ...start, battle: { ...start.battle, obstacles: { [hexKey(fromOffset(1, 0))]: "drum" } } };
  const { battle, events } = play(ready, { type: "hitObstacle", squad: "a1", target: fromOffset(1, 0) });
  // Three hexes to 4,0, over the grease and one further, right in front of the welder
  assert.ok(events.some((event) => event.type === "obstacleRolled" && event.path.length === 8));
  assert.deepEqual(Object.keys(battle.obstacles), [hexKey(fromOffset(8, 0))]);
});

test("walking over it is nothing special", () => {
  const start = battleOf([at("welder", 0, 0)], [at("welder", 7, 0)], {}, lane("dggggggd"));
  const { battle } = play(start, { type: "moveSquad", squad: "a1", to: fromOffset(2, 0) });
  assert.deepEqual(findSquad(battle, "a1")?.hex, fromOffset(2, 0));
});
