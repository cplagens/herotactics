// Heroes and their spells (GAME_DESIGN §5, §6). Values: foreman of `mini`, power 3, magnet costs 2, patch 1.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands } from "../../../src/core/apply.ts";
import { findSquad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, raised, refusal, rules } from "../../fixtures/battle.ts";

const cast = (spell: string, column: number, row: number, squad = "a1"): Command => ({
  type: "castSpell",
  squad,
  spell,
  target: fromOffset(column, row),
});
const end = (squad: string): Command => ({ type: "endTurn", squad });
const offered = (state: GameState) =>
  legalCommands(rules, state, "amber").flatMap((c) => (c.type === "castSpell" ? [c.spell] : []));

test("a hero fights like a squad and brings spell power, others have none", () => {
  const { battle } = play(battleOf([at("foreman", 0, 2)], [at("welder", 1, 2)]), {
    type: "attack",
    squad: "a1",
    target: "d1",
  });
  assert.partialDeepStrictEqual(findSquad(battle, "d1"), { health: 15, power: 0 });
  assert.partialDeepStrictEqual(findSquad(battle, "a1"), { health: 17, power: 3 });
});

test("a spell costs power, reports itself before its effect and ends the turn", () => {
  const start = battleOf([at("foreman", 0, 2)], [at("welder", 4, 2)]);
  const { battle, events } = play(start, cast("magnet", 4, 2));
  assert.deepEqual(events, [
    { type: "spellCast", squad: "a1", spell: "magnet", target: fromOffset(4, 2), power: 1 },
    {
      type: "squadShoved",
      squad: "a1",
      target: "d1",
      path: [4, 3, 2, 1].map((column) => fromOffset(column, 2)),
    },
    { type: "turnStarted", squad: "d1" },
  ]);
  assert.equal(findSquad(battle, "a1")?.power, 1);
});

test("power does not come back in a new round, and only affordable spells are offered", () => {
  const start = battleOf([at("foreman", 0, 2)], [at("welder", 4, 2)], { a1: { health: 5 } });
  assert.deepEqual(new Set(offered(start)), new Set(["magnet", "patch"]));
  const later = play(start, cast("magnet", 4, 2), end("d1")).state;
  assert.equal(later.battle?.round, 2);
  assert.equal(refusal(later, cast("magnet", 1, 2)), "noPower");
  assert.deepEqual(offered(later), ["patch"]);
  // Healing itself keeps both changes: the health and the price
  const healed = play(later, cast("patch", 0, 2)).battle;
  assert.partialDeepStrictEqual(findSquad(healed, "a1"), { health: 15, power: 0 });
});

test("spells keep to the rules of their effect, a refused one costs nothing", () => {
  const start = battleOf([at("foreman", 0, 2), at("welder", 1, 2)], [at("welder", 4, 2)]);
  assert.equal(refusal(start, cast("patch", 1, 2)), "noEffect");
  assert.equal(refusal(start, cast("patch", 4, 2)), "outOfRange");
  assert.equal(refusal(start, cast("magnet", 3, 2)), "noTarget");
  assert.equal(refusal(start, cast("magnet", -1, 2)), "noTarget");
  assert.equal(start.battle && findSquad(start.battle, "a1")?.power, 3);
});

test("only the spells of the hero itself: unknown ones and other squads are refused", () => {
  const start = battleOf([at("foreman", 0, 2)], [at("welder", 4, 2)]);
  assert.equal(refusal(start, cast("fireball", 4, 2)), "noSpell");
  const welder = play(start, end("a1")).state;
  assert.equal(refusal(welder, cast("magnet", 0, 2, "d1")), "noSpell");
  assert.equal(refusal(start, cast("magnet", 0, 2, "d1")), "notActive");
});

test("a spell can end the battle", () => {
  const start = raised(battleOf([at("foreman", 0, 2)], [at("welder", 4, 2)], { d1: { health: 6 } }), 4, 2, 2);
  const { battle, events } = play(start, cast("magnet", 4, 2));
  assert.equal(battle.winner, "attacker");
  assert.deepEqual(
    events.map(({ type }) => type),
    ["spellCast", "squadShoved", "squadFell", "squadRouted", "battleEnded"],
  );
});
