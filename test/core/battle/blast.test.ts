// Area damage and reloading (GAME_DESIGN §6). Launcher of `mini`: range 4, radius 1, attack 8, reload 1.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands } from "../../../src/core/apply.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import {
  at,
  battleOf,
  play,
  raised,
  refusal,
  rules,
  board as startBoard,
  undefended,
} from "../../fixtures/battle.ts";

const blast = (column: number, row: number, squad = "a1"): Command => ({
  type: "useAbility",
  squad,
  ability: 0,
  target: fromOffset(column, row),
});
const end = (squad: string): Command => ({ type: "endTurn", squad });
const healthAfter = (start: GameState, command: Command, id: string) =>
  findSquad(play(start, command).battle, id)?.health;

test("a blast hits everyone around the hex, friend and foe, and nobody answers", () => {
  const start = battleOf(
    [at("launcher", 0, 2), at("welder", 2, 2)],
    [at("welder", 3, 2), at("welder", 4, 2), at("welder", 4, 4)],
  );
  const { events, battle } = play(start, blast(3, 2));
  const hit = { type: "squadHit", squad: "a1", damage: 5, absorbed: 0, health: 15, counter: false };
  const [first, ...rest] = events;
  assert.ok(first?.type === "areaStruck");
  assert.deepEqual([first.squad, first.target, first.hexes.length], ["a1", fromOffset(3, 2), 7]);
  assert.deepEqual(rest.slice(0, 3), [
    { ...hit, target: "a2" },
    { ...hit, target: "d1" },
    { ...hit, target: "d2" },
  ]);
  assert.equal(findSquad(battle, "d3")?.health, 20);
  assert.equal(findSquad(battle, "a1")?.health, 12);
});

test("a blast may aim at an empty hex and at the edge, but must hit an enemy", () => {
  const start = battleOf([at("launcher", 0, 2), at("welder", 2, 2)], [at("welder", 4, 2)]);
  assert.equal(healthAfter(start, blast(3, 2), "d1"), 15);
  const [event] = play(start, blast(4, 2)).events;
  assert.ok(event?.type === "areaStruck");
  assert.equal(event.hexes.length, 6);
  assert.equal(refusal(start, blast(2, 2)), "noEffect");
  assert.equal(refusal(start, blast(5, 2)), "noTarget");
  const gone = battleOf([at("launcher", 0, 2)], [at("welder", 3, 2), at("welder", 4, 4)], {
    d1: { health: 0 },
  });
  assert.equal(refusal(gone, blast(3, 2)), "noEffect");
});

test("a blast must not reach its own squad, so neighbours are too close to aim at", () => {
  const start = battleOf([at("launcher", 0, 2)], [at("welder", 1, 2)]);
  assert.equal(refusal(start, blast(1, 2)), "tooClose");
  assert.equal(refusal(start, blast(0, 2)), "tooClose");
  assert.equal(refusal(start, blast(2, 2)), null);
  const far = battleOf([at("launcher", 0, 0)], [at("welder", 4, 4)]);
  assert.equal(refusal(far, blast(4, 4)), "outOfRange");
});

test("a blast counts armour, wounds, high ground, cover and shields, but no flanking", () => {
  const plain = battleOf([at("launcher", 0, 2)], [at("welder", 3, 2)]);
  assert.equal(healthAfter(plain, blast(3, 2), "d1"), 15);
  const wounded = battleOf([at("launcher", 0, 2)], [at("welder", 3, 2)], { a1: { health: 5 } });
  assert.equal(healthAfter(wounded, blast(3, 2), "d1"), 17);
  const soft = battleOf([at("launcher", 0, 2)], [at("slinger", 3, 2)]);
  // The slinger is faster and has to pass first
  assert.equal(healthAfter(undefended(play(soft, end("d1")).state), blast(3, 2), "d1"), 5);
  const shielded = battleOf([at("launcher", 0, 2)], [at("welder", 3, 2)], { d1: { shield: 4 } });
  assert.equal(healthAfter(shielded, blast(3, 2), "d1"), 19);

  // Rubble: 5 × 75 % = 3, from high ground 5 × 90 % = 4
  const covered = battleOf([at("launcher", 0, 2)], [at("welder", 2, 1)]);
  assert.equal(healthAfter(covered, blast(2, 2), "d1"), 17);
  assert.equal(healthAfter(raised(covered, 0, 2, 2), blast(2, 2), "d1"), 16);

  // Next to the launcher with an own squad on the other side: an attack would flank
  const between = battleOf([at("launcher", 0, 2), at("welder", 2, 2)], [at("welder", 1, 2)]);
  assert.equal(healthAfter(between, blast(2, 2), "d1"), 15);
});

test("a blast can rout several squads and end the battle", () => {
  const start = battleOf([at("launcher", 0, 2)], [at("welder", 3, 2), at("welder", 4, 2)], {
    d1: { health: 5 },
    d2: { health: 1 },
  });
  const { battle, events } = play(start, blast(3, 2));
  assert.deepEqual(
    events.map(({ type }) => type),
    ["areaStruck", "squadHit", "squadRouted", "squadHit", "squadRouted", "battleEnded"],
  );
  assert.equal(battle.winner, "attacker");
});

test("reloading: the ability pauses for one own turn, everything else stays possible", () => {
  const start = battleOf([at("launcher", 0, 2)], [at("welder", 3, 2)]);
  const offered = (state: GameState) =>
    legalCommands(rules, state, "amber").some(({ type }) => type === "useAbility");
  assert.ok(offered(start));

  const reloading = play(start, blast(3, 2), end("d1")).state;
  assert.equal(refusal(reloading, blast(3, 2)), "reloading");
  assert.ok(!offered(reloading));
  assert.ok(legalCommands(rules, reloading, "amber").some(({ type }) => type === "moveSquad"));

  const ready = play(reloading, end("a1"), end("d1")).state;
  assert.ok(offered(ready));
  assert.equal(refusal(ready, blast(3, 2)), null);
});

test("reloading counts for each ability on its own", () => {
  const units = rules.units.map((unit) =>
    unit.id === "launcher"
      ? { ...unit, abilities: [...(unit.abilities ?? []), { use: "push" as const, range: 4, distance: 1 }] }
      : unit,
  );
  const ground = { rules: { ...rules, units }, board: startBoard, attacker: "amber", defender: "violet" };
  const start = battleOf([at("launcher", 0, 2)], [at("welder", 3, 2)], {}, ground);
  assert.deepEqual(findSquad(start.battle ?? assert.fail(), "a1")?.reload, [0, 0]);
  const { battle } = play(start, blast(3, 2));
  assert.deepEqual(findSquad(battle, "a1")?.reload, [2, 0]);
});
