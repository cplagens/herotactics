// The ground breaks around a boss (GAME_DESIGN §6). Of `mini`: the hulk (health 40) turns the hexes beside it into wires,
// which hurt by 4, once it has less than half of its health.
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyBattle } from "../../../src/core/battle/apply.ts";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { BattleCommand } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const blow = { type: "attack", squad: "a1", target: "d1" } as const satisfies BattleCommand;
const near = (health: number) =>
  battleOf([at("slinger", 0, 0), at("welder", 3, 2)], [at("hulk", 2, 2), at("welder", 1, 2)], {
    d1: { health },
    a1: { hex: fromOffset(4, 2) },
  });

test("the ground changes with the blow that takes a boss below half of its health", () => {
  const { battle, events } = play(near(21), blow);
  const types = events.map(({ type }) => type);
  assert.deepEqual(types.slice(0, 4), ["squadHit", "groundBroke", "squadHarmed", "squadHarmed"]);
  const [, broke] = events;
  assert.ok(broke?.type === "groundBroke");
  assert.deepEqual([broke.squad, broke.to], ["d1", "wires"]);
  // Friend and foe beside it are hurt at once, the boss is not
  assert.deepEqual(
    ["a2", "d2"].map((id) => findSquad(battle, id)?.health),
    [16, 16],
  );
  assert.equal(battle.board[hexKey(fromOffset(3, 2))]?.terrain, "wires");
  assert.equal(battle.board[hexKey(fromOffset(2, 2))]?.terrain, "deck");
  // Two hexes away nothing happens, and nobody can walk in the wall now either
  assert.equal(battle.board[hexKey(fromOffset(4, 2))]?.terrain, "deck");
  assert.ok(broke.hexes.every((hex) => battle.board[hexKey(hex)]?.terrain === "wires"));
});

test("not before that, and not again afterwards", () => {
  const broken = (health: number) =>
    play(near(health), blow).events.some(({ type }) => type === "groundBroke");
  // The slinger takes 4 from it
  assert.deepEqual(
    [broken(40), broken(24), broken(23), broken(20), broken(19)],
    [false, false, true, true, false],
  );
});

test("whoever falls with the blow takes nobody along", () => {
  const start = near(21);
  assert.ok(start.battle);
  const weak = {
    ...rules,
    units: rules.units.map((unit) => (unit.id === "slinger" ? { ...unit, attack: 90 } : unit)),
  };
  const result = applyBattle(weak, start.battle, blow);
  assert.ok(result.ok && !result.events.some(({ type }) => type === "groundBroke"));
});

test("fire instead of another ground, and the forecast tells it", () => {
  const start = near(21);
  assert.ok(start.battle);
  const burn = { harm: 5, rounds: 2 };
  const units = rules.units.map((unit) =>
    unit.id === "hulk" ? { ...unit, upheaval: { radius: 1, burn } } : unit,
  );
  const result = applyBattle({ ...rules, units }, start.battle, blow);
  assert.ok(result.ok);
  assert.deepEqual(
    result.events.slice(1, 4).map(({ type }) => type),
    ["groundBroke", "fireSpread", "squadHarmed"],
  );
  assert.equal(findSquad(result.battle, "a2")?.health, 15);
  assert.equal(result.battle.fires[hexKey(fromOffset(3, 2))]?.until, 3);
  const seen = foresee(rules, start, blow);
  assert.ok(seen.ok && seen.events.some(({ event, certain }) => event.type === "groundBroke" && certain));
});
