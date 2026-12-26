// Ground that gives way (GAME_DESIGN §6). Of `mini`: a hatch holds once and then is loose, below that is a shaft. The winch
// pushes 2 hexes far.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const end = (squad: string) => ({ type: "endTurn", squad }) as const;
const go = (column: number) => ({ type: "moveSquad", squad: "a1", to: fromOffset(column, 0) }) as const;
const push = { type: "useAbility", squad: "a1", ability: 1, target: fromOffset(1, 0) } as const;

/** Changes the ground of the first row, by column. */
function laid(state: GameState, ground: Readonly<Record<number, string>>): GameState {
  assert.ok(state.battle);
  const board = { ...state.battle.board };
  for (const [column, terrain] of Object.entries(ground)) {
    const hex = fromOffset(Number(column), 0);
    board[hexKey(hex)] = { hex, terrain, height: 0 };
  }
  return { ...state, battle: { ...state.battle, board } };
}
const duel = (ground: Readonly<Record<number, string>>) =>
  laid(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), ground);
const shove = (ground: Readonly<Record<number, string>>) =>
  laid(battleOf([at("winch", 0, 0)], [at("welder", 1, 0), at("welder", 4, 4)]), ground);

test("it holds whoever ends a turn on it once, and only once", () => {
  const { state, battle, events } = play(duel({ 1: "hatch" }), go(1), end("a1"));
  assert.deepEqual(events.slice(1), [
    { type: "groundGave", squad: "a1", hex: fromOffset(1, 0), from: "hatch", to: "loose" },
    { type: "turnStarted", squad: "d1" },
  ]);
  assert.equal(findSquad(battle, "a1")?.health, 20);
  const later = play(state, end("d1"), end("a1"));
  assert.deepEqual(
    later.events.filter(({ type }) => type !== "squadDefended").map(({ type }) => type),
    ["turnStarted", "groundGave", "squadFell", "squadRouted", "battleEnded"].flatMap((type) =>
      type === "turnStarted" ? ["roundStarted", type] : type,
    ),
  );
  assert.equal(findSquad(later.battle, "a1")?.health, 0);
  assert.equal(later.battle.board[hexKey(fromOffset(1, 0))]?.terrain, "shaft");
});

test("passing through and waiting do no harm to it", () => {
  const { battle } = play(duel({ 1: "loose" }), go(2), end("a1"));
  assert.equal(battle.board[hexKey(fromOffset(1, 0))]?.terrain, "loose");
  const waits = play(duel({ 0: "loose" }), { type: "wait", squad: "a1" });
  assert.equal(waits.battle.board[hexKey(fromOffset(0, 0))]?.terrain, "loose");
});

test("whoever is shoved onto it cracks it, or falls", () => {
  const cracked = play(shove({ 3: "hatch" }), push);
  assert.equal(cracked.battle.board[hexKey(fromOffset(3, 0))]?.terrain, "loose");
  assert.ok((findSquad(cracked.battle, "d1")?.health ?? 0) > 0);
  const { battle, events } = play(shove({ 3: "loose" }), push);
  assert.ok(events.some((event) => event.type === "squadFell" && event.squad === "d1" && event.deep));
  assert.equal(findSquad(battle, "d1")?.health, 0);
});

test("a fire falls with the ground, and nobody can go there any more", () => {
  const start = shove({ 3: "loose" });
  assert.ok(start.battle);
  const key = hexKey(fromOffset(3, 0));
  const { battle } = play(
    { ...start, battle: { ...start.battle, fires: { [key]: { harm: 1, until: 9 } } } },
    push,
  );
  assert.deepEqual(battle.fires, {});
  const goals = legalBattleCommands(rules, { ...battle, active: "d2", moved: false });
  assert.ok(!goals.some((one) => one.type === "moveSquad" && hexKey(one.to) === key));
});

test("the forecast tells both apart who fall with one command", () => {
  const foresight = foresee(rules, shove({ 0: "loose", 3: "loose" }), push);
  assert.ok(foresight.ok);
  const fallen = foresight.events.flatMap(({ event }) => (event.type === "squadFell" ? [event.squad] : []));
  assert.deepEqual(fallen.sort(), ["a1", "d1"]);
});
