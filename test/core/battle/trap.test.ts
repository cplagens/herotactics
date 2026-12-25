// Traps that somebody sets (GAME_DESIGN §6). Of `mini`: the trapper sets them beside itself, 5 harm, and pushes 1 hex.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseBattleCommand } from "../../../src/ai/battle/choose.ts";
import { SKILLS } from "../../../src/ai/battle/skill.ts";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { findSquad, type Traps } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey, sameHex } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, refusal, rules } from "../../fixtures/battle.ts";

const use = (ability: number, column: number, row: number, squad = "a1"): Command => ({
  ...{ type: "useAbility", squad, ability },
  target: fromOffset(column, row),
});
const move = (squad: string, column: number, row: number): Command => ({
  ...{ type: "moveSquad", squad },
  to: fromOffset(column, row),
});
const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const typesOf = (events: readonly { readonly type: string }[]) => events.map(({ type }) => type);

/** The same battle with a trap of the attacker, or of the defender. */
function trapped(start: GameState, column: number, row: number, side: "attacker" | "defender" = "attacker") {
  assert.ok(start.battle);
  const traps: Traps = { [key(column, row)]: { side, harm: 5 } };
  return { ...start, battle: { ...start.battle, traps } };
}

test("a trap lies on free ground beside whoever sets it, one for each hex", () => {
  const start = battleOf([at("trapper", 1, 2), at("welder", 0, 2)], [at("welder", 4, 2)]);
  const { battle, events } = play(start, use(0, 2, 2));
  assert.deepEqual(events[0], {
    ...{ type: "trapSet", squad: "a1", side: "attacker", harm: 5 },
    hex: fromOffset(2, 2),
  });
  assert.deepEqual(battle.traps, { [key(2, 2)]: { side: "attacker", harm: 5 } });
  assert.equal(refusal(start, use(0, 0, 2)), "occupied");
  assert.equal(refusal(start, use(0, 1, 2)), "occupied");
  assert.equal(refusal(start, use(0, 3, 2)), "outOfRange");
  assert.equal(refusal(trapped(start, 2, 2), use(0, 2, 2)), "noEffect");
  // Nobody could step on a wall
  assert.equal(refusal(battleOf([at("trapper", 1, 2)], [at("welder", 4, 2)]), use(0, 1, 1)), "noEffect");
});

test("an enemy who steps on it is caught there and can still act, the own side passes", () => {
  const start = trapped(battleOf([at("welder", 0, 2)], [at("welder", 3, 2)]), 2, 2, "defender");
  const { battle, events } = play(start, move("a1", 2, 2));
  assert.deepEqual(typesOf(events), ["squadMoved", "trapSprung"]);
  assert.deepEqual(events[1], {
    ...{ type: "trapSprung", squad: "a1", hex: fromOffset(2, 2) },
    ...{ damage: 5, absorbed: 0, health: 15 },
  });
  assert.deepEqual(battle.traps, {});
  assert.equal(battle.active, "a1");
  const own = trapped(battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]), 1, 2);
  assert.deepEqual(typesOf(play(own, move("a1", 1, 2)).events), ["squadMoved"]);
});

test("nobody walks across the trap of an enemy", () => {
  // Walls stand above and below: row 2 is the only way
  const goals = (state: GameState) =>
    legalBattleCommands(rules, state.battle as NonNullable<GameState["battle"]>).flatMap((command) =>
      command.type === "moveSquad" ? [command.to] : [],
    );
  const start = battleOf([at("welder", 0, 2)], [at("welder", 4, 0)]);
  const free = goals(start);
  assert.ok(free.some((hex) => sameHex(hex, fromOffset(2, 2))));
  const caught = goals(trapped(start, 1, 2, "defender"));
  assert.ok(caught.some((hex) => sameHex(hex, fromOffset(1, 2))));
  assert.ok(!caught.some((hex) => sameHex(hex, fromOffset(2, 2))));
});

test("whoever is routed by it loses the turn, and the last one the battle", () => {
  const weak = { a1: { health: 5 } };
  const two = battleOf([at("welder", 0, 2), at("welder", 0, 4)], [at("welder", 4, 2)], weak);
  const { battle, events } = play(trapped(two, 1, 2, "defender"), move("a1", 1, 2));
  assert.deepEqual(typesOf(events), ["squadMoved", "trapSprung", "squadRouted", "turnStarted"]);
  assert.equal(battle.active, "d1");
  assert.equal(battle.moved, false);
  const one = trapped(battleOf([at("welder", 0, 2)], [at("welder", 4, 2)], weak), 1, 2, "defender");
  assert.equal(play(one, move("a1", 1, 2)).battle.winner, "defender");
});

test("a shove ends in it, even if it would go further", () => {
  const start = trapped(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]), 2, 2);
  const { battle, events } = play(start, use(1, 1, 2));
  assert.deepEqual(typesOf(events), ["squadShoved", "trapSprung", "turnStarted"]);
  assert.partialDeepStrictEqual(findSquad(battle, "d1"), { hex: fromOffset(2, 2), health: 15 });
  // Its own trap does nothing to it
  const own = trapped(battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]), 2, 2, "defender");
  assert.deepEqual(findSquad(play(own, use(1, 1, 2)).battle, "d1")?.hex, fromOffset(3, 2));
});

test("the forecast knows, and the AI does not step in for nothing", () => {
  const start = trapped(battleOf([at("welder", 0, 2)], [at("welder", 3, 2)]), 2, 2, "defender");
  const seen = foresee(rules, start, { type: "moveSquad", squad: "a1", to: fromOffset(2, 2) });
  assert.ok(seen.ok);
  assert.deepEqual(typesOf(seen.events.map(({ event }) => event)), ["squadMoved", "trapSprung"]);
  const weak = trapped(
    battleOf([at("welder", 0, 2)], [at("welder", 4, 2)], { a1: { health: 5 } }),
    1,
    2,
    "defender",
  );
  assert.ok(weak.battle);
  const choice = chooseBattleCommand(rules, weak.battle, SKILLS.hardest, weak.random);
  assert.ok(choice.type !== "moveSquad" || !sameHex(choice.to, fromOffset(1, 2)));
});
