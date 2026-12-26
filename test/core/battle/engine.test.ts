// Engines (GAME_DESIGN §6). That of `mini`: the launcher rail shoots 3 hexes far with attack 9, twice: loaded, then with one bolt left.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import { readMap } from "../../../src/core/map.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, type Ground, play, raised, refusal, rules } from "../../fixtures/battle.ts";

/** Seven by five hexes of flat deck. */
const deck: Ground = {
  rules,
  board: readMap({
    id: "deck",
    legend: { d: "deck" },
    rows: Array.from({ length: 5 }, () => "d0 d0 d0 d0 d0 d0 d0"),
  }),
  attacker: "amber",
  defender: "violet",
};
const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const fire = (squad: string): Command => ({ type: "hitObstacle", squad, target: fromOffset(1, 2) });

function withThings(start: GameState, things: Readonly<Record<string, string>>): GameState {
  assert.ok(start.battle);
  return { ...start, battle: { ...start.battle, obstacles: things } };
}
const RAIL = { [key(1, 2)]: "rail" };

test("the bolt flies away from whoever fires it and hits everybody on its way, friend and foe", () => {
  const start = withThings(
    battleOf(
      [at("welder", 0, 2), at("welder", 3, 2)],
      [at("welder", 4, 2), at("welder", 5, 2)],
      { a2: { acted: true } },
      deck,
    ),
    RAIL,
  );
  assert.ok(start.battle);
  const { battle, events } = play(start, fire("a1"));
  // 9 - 3 armour. The last one stands four hexes behind the engine
  const health = ["a1", "a2", "d1", "d2"].map((id) => findSquad(battle, id)?.health);
  assert.deepEqual(health, [20, 14, 14, 20]);
  assert.deepEqual(battle.obstacles, { [key(1, 2)]: "rail-last" });
  const [first] = events;
  assert.ok(first?.type === "engineFired");
  assert.deepEqual(first.hexes, [fromOffset(2, 2), fromOffset(3, 2), fromOffset(4, 2)]);
  assert.deepEqual(afterEvent(start.battle, first).obstacles, battle.obstacles);
});

test("whoever stands on the other side fires the other way, and the last bolt leaves it empty", () => {
  const start = withThings(
    battleOf([at("welder", 0, 2)], [at("slinger", 2, 2)], { a1: { acted: true } }, deck),
    { [key(1, 2)]: "rail-last" },
  );
  const { battle } = play(start, fire("d1"));
  assert.equal(findSquad(battle, "a1")?.health, 14);
  assert.deepEqual(battle.obstacles, { [key(1, 2)]: "rail-empty" });
});

test("an empty one does nothing, and nobody fires from afar or at nothing", () => {
  const near = battleOf([at("welder", 0, 2)], [at("welder", 3, 2)], {}, deck);
  assert.equal(refusal(withThings(near, { [key(1, 2)]: "rail-empty" }), fire("a1")), "noEffect");
  const away = battleOf([at("slinger", 0, 0)], [at("welder", 3, 2)], {}, deck);
  assert.equal(refusal(withThings(away, RAIL), fire("a1")), "outOfRange");
  const nobody = withThings(battleOf([at("welder", 0, 2)], [at("welder", 3, 4)], {}, deck), RAIL);
  assert.equal(refusal(nobody, fire("a1")), "noEffect");
  assert.ok(nobody.battle);
  assert.ok(!legalBattleCommands(rules, nobody.battle).some(({ type }) => type === "hitObstacle"));
});

test("something in the way stops the bolt, and what can burst does", () => {
  const start = battleOf([at("welder", 0, 2)], [at("welder", 4, 2)], {}, deck);
  assert.equal(refusal(withThings(start, { ...RAIL, [key(2, 2)]: "slab" }), fire("a1")), "noEffect");
  const drum = play(withThings(start, { ...RAIL, [key(3, 2)]: "drum" }), fire("a1"));
  assert.deepEqual(drum.battle.obstacles, { [key(1, 2)]: "rail-last" });
  // By the drum (8 - 3) and not by the bolt, which ends there
  assert.equal(findSquad(drum.battle, "d1")?.health, 15);
});

test("a bolt does not climb, but it flies over a chasm", () => {
  const start = withThings(battleOf([at("welder", 0, 2)], [at("welder", 3, 2)], {}, deck), RAIL);
  assert.equal(refusal(raised(start, 2, 2, 1), fire("a1")), "noEffect");
  assert.ok(start.battle);
  const field = start.battle.board[key(2, 2)];
  assert.ok(field);
  const board = { ...start.battle.board, [key(2, 2)]: { ...field, terrain: "shaft" } };
  const { battle } = play({ ...start, battle: { ...start.battle, board } }, fire("a1"));
  assert.equal(findSquad(battle, "d1")?.health, 14);
});
