// Boards and units: test/fixtures/battle.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { createDistances } from "../../src/ai/battle/distances.ts";
import { applyBattle } from "../../src/core/battle/apply.ts";
import { type BattleState, isStanding } from "../../src/core/battle/state.ts";
import type { BattleCommand } from "../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import type { GameState } from "../../src/core/state.ts";
import { at, battleOf, rules } from "../fixtures/battle.ts";
import { battles } from "../fixtures/battles.ts";

function battleIn({ battle }: GameState): BattleState {
  assert.ok(battle);
  return battle;
}

/** The commands of the AI until the turn of the active squad is over. */
function turnOf(state: GameState): { commands: BattleCommand[]; after: BattleState } {
  let battle = battleIn(state);
  const commands: BattleCommand[] = [];
  for (;;) {
    const command = chooseBattleCommand(rules, battle);
    const result = applyBattle(rules, battle, command);
    assert.ok(result.ok);
    commands.push(command);
    battle = result.battle;
    if (command.type !== "moveSquad") return { commands, after: battle };
  }
}

test("routs a squad when it can, and prefers it to a healthy one", () => {
  const state = battleOf([at("slinger", 0, 2)], [at("welder", 2, 2), at("welder", 2, 3)], {
    d2: { health: 3 },
  });
  const { after } = turnOf(state);
  assert.equal(after.squads.find(({ id }) => id === "d2")?.health, 0);
});

test("wins at once if one attack is enough", () => {
  const state = battleOf([at("welder", 0, 2)], [at("medic", 3, 2)], { d1: { health: 2, acted: true } });
  const ready = { ...battleIn(state), active: "a1" };
  assert.equal(turnOf({ ...state, battle: ready }).after.winner, "attacker");
});

test("goes towards an enemy that is out of reach", () => {
  const state = battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]);
  const { commands } = turnOf(state);
  assert.equal(commands[0]?.type, "moveSquad");
});

test("heals instead of idling", () => {
  const state = battleOf([at("medic", 0, 2), at("welder", 0, 1)], [at("welder", 4, 4)], {
    a2: { health: 8 },
  });
  const { after } = turnOf(state);
  const welder = after.squads.find(({ id }) => id === "a2");
  assert.ok(welder && (welder.health > 8 || welder.shield > 0));
});

test("distance: walks around walls, and as far as the range of the attack", () => {
  const { board } = battleIn(battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]));
  const distances = createDistances(rules, board);
  const number = (column: number, row: number) => distances.numberOf(fromOffset(column, row));
  const way = distances.on(board);
  assert.equal(way("welder")(number(3, 2), number(4, 2)), 0);
  // One level up to column 2, then down again
  assert.equal(way("welder")(number(0, 2), number(4, 2)), 4);
  assert.equal(way("slinger")(number(1, 2), number(4, 2)), 0);

  const blocked = { ...board };
  for (const row of [0, 2, 4]) {
    const field = board[hexKey(fromOffset(1, row))];
    assert.ok(field);
    blocked[hexKey(field.hex)] = { ...field, terrain: "bulkhead" };
  }
  assert.ok(distances.on(blocked)("welder")(number(0, 2), number(4, 2)) >= 50);
  assert.equal(way("welder")(number(0, 2), number(4, 2)), 4);
});

// Every named battle, so both stories, all abilities and all spells
for (const [name, { rules: story, state }] of Object.entries(battles)) {
  test(`${name}: plays legally, repeatably and without breaking the board`, () => {
    let battle = battleIn(state);
    for (let count = 0; count < 24 && !battle.winner; count++) {
      const command = chooseBattleCommand(story, battle, 300);
      if (count < 4) assert.deepEqual(chooseBattleCommand(story, structuredClone(battle), 300), command);
      const result = applyBattle(story, battle, command);
      assert.ok(result.ok);
      battle = result.battle;
      const standing = battle.squads.filter(isStanding);
      assert.equal(new Set(standing.map(({ hex }) => hexKey(hex))).size, standing.length);
      assert.ok(battle.squads.every(({ health, shield, power }) => health >= 0 && shield >= 0 && power >= 0));
    }
  });
}
