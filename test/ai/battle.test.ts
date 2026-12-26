// Boards and units: test/fixtures/battle.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { createDistances } from "../../src/ai/battle/distances.ts";
import { adviseBattle, playBattle, SKILLS, skillIn } from "../../src/ai/battle/skill.ts";
import { apply } from "../../src/core/apply.ts";
import { applyBattle } from "../../src/core/battle/apply.ts";
import { type BattleState, isStanding } from "../../src/core/battle/state.ts";
import type { BattleCommand } from "../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import { readMap } from "../../src/core/map.ts";
import { seedRng } from "../../src/core/rng.ts";
import { DIFFICULTIES, type GameState } from "../../src/core/state.ts";
import { shoals } from "../../stories/great-ebb/maps/shoals.ts";
import ebb from "../../stories/great-ebb/story.ts";
import { at, battleOf, rules } from "../fixtures/battle.ts";
import { battles } from "../fixtures/battles.ts";

const sure = { budget: 3000, mistakes: 0 };
const quick = { budget: 300, mistakes: 0 };
const random = seedRng(1, "test");

function battleIn({ battle }: GameState): BattleState {
  assert.ok(battle);
  return battle;
}

/** The commands of the AI until the turn of the active squad is over. */
function turnOf(state: GameState): { commands: BattleCommand[]; after: BattleState } {
  let battle = battleIn(state);
  const commands: BattleCommand[] = [];
  for (;;) {
    const command = chooseBattleCommand(rules, battle, sure, random);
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

test("mistakes come from the random numbers: some at a low rate, none at zero, the same again next time", () => {
  const battle = battleIn(battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]));
  const chosen = (mistakes: number) =>
    Array.from({ length: 40 }, (_, seed) =>
      JSON.stringify(chooseBattleCommand(rules, battle, { budget: 1, mistakes }, seedRng(seed, "test"))),
    );
  assert.equal(new Set(chosen(0)).size, 1);
  const best = chosen(0)[0];
  const others = chosen(30).filter((command) => command !== best).length;
  assert.ok(others > 0 && others < 20, `${others} of 40`);
  assert.deepEqual(chosen(30), chosen(30));
});

test("looks as many turns of the enemy ahead as the level says, and stays legal and repeatable", () => {
  const battle = battleIn(battleOf([at("slinger", 0, 2), at("welder", 0, 0)], [at("welder", 4, 2)]));
  const choose = () => chooseBattleCommand(rules, battle, { budget: 2000, mistakes: 0, ahead: 3 }, random);
  const command = choose();
  assert.ok(applyBattle(rules, battle, command).ok);
  assert.deepEqual(choose(), command);
  assert.ok((SKILLS.hardest.ahead ?? 1) > (SKILLS.hard.ahead ?? 1));
});

test("gives up when it is hopeless, but not in round 1 and never for a person", () => {
  const lost = battleOf([at("welder", 0, 2)], [at("welder", 4, 2)], { a1: { health: 6, acted: true } });
  const second: GameState = {
    ...lost,
    controllers: { amber: "ai", violet: "human" },
    battle: { ...battleIn(lost), round: 2, active: "a1" },
  };
  assert.deepEqual(playBattle(rules, second), { type: "retreat", squad: "a1" });
  const first = { ...second, battle: { ...battleIn(second), round: 1 } };
  assert.notEqual(playBattle(rules, first).type, "retreat");
  assert.notEqual(
    playBattle(rules, { ...second, controllers: { amber: "human", violet: "ai" } }).type,
    "retreat",
  );
  const squads = battleIn(second).squads.map((squad) => ({ ...squad, health: 8 }));
  const even = { ...second, battle: { ...battleIn(second), squads } };
  assert.notEqual(playBattle(rules, even).type, "retreat");
});

test("the level counts only against a person", () => {
  const state = battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]);
  for (const battle of DIFFICULTIES) {
    const game = { ...state, difficulty: { battle, world: "normal" as const } };
    assert.equal(skillIn(game), SKILLS[battle]);
    assert.equal(skillIn({ ...game, controllers: { amber: "ai", violet: "ai" } }), SKILLS.normal);
  }
});

test("advice is a whole turn: a move with the action after it, all of it legal", () => {
  const state = {
    ...battleOf([at("slinger", 0, 2)], [at("welder", 4, 2)], { d1: { health: 2 } }),
    difficulty: { battle: "easy", world: "normal" },
  } as const;
  const advice = adviseBattle(rules, state);
  assert.deepEqual(
    advice.map(({ type }) => type),
    ["moveSquad", "attack"],
  );
  let game: GameState = state;
  for (const command of advice) {
    const result = apply(rules, game, command);
    assert.ok(result.ok);
    game = result.state;
  }
  assert.equal(game.battle?.winner, "attacker");
});

test("every command moves the random numbers on, and the same game goes the same way", () => {
  const start = {
    ...battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]),
    difficulty: { battle: "easy", world: "normal" },
  } as const;
  const run = () => {
    let state: GameState = start;
    for (let count = 0; count < 6 && !state.battle?.winner; count++) {
      const result = apply(rules, state, playBattle(rules, state));
      assert.ok(result.ok);
      assert.notDeepEqual(result.state.random, state.random);
      state = result.state;
    }
    return state;
  };
  assert.deepEqual(run(), run());
});

test("distance: walks around walls, and as far as the range of the attack", () => {
  const { board } = battleIn(battleOf([at("welder", 0, 2)], [at("welder", 4, 2)]));
  const distances = createDistances(rules, board);
  const number = (column: number, row: number) => distances.numberOf(fromOffset(column, row));
  const way = distances.on({ board, barriers: {}, obstacles: {}, mist: null, round: 1 }, "attacker");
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
  assert.ok(
    distances.on({ board: blocked, barriers: {}, obstacles: {}, mist: null, round: 1 }, "attacker")("welder")(
      number(0, 2),
      number(4, 2),
    ) >= 50,
  );
  assert.equal(way("welder")(number(0, 2), number(4, 2)), 4);
});

// An answered attack costs more than it does, and still somebody has to end this
for (const level of ["normal", "hardest"] as const) {
  for (const unit of ["drowned.wader", "drowned.bosun"]) {
    test(`${unit}, ${level}: attacks an enemy that only defends itself`, () => {
      const board = readMap(shoals);
      const ground = { rules: ebb, board, attacker: "league", defender: "drowned" };
      const start = battleOf([at("league.harbourmaster", 4, 4)], [at(unit, 5, 4)], {}, ground);
      let battle = battleIn(start);
      while (!battle.winner && battle.round <= 40) {
        const command: BattleCommand =
          battle.active === "a1"
            ? { type: "endTurn", squad: "a1" }
            : chooseBattleCommand(ebb, battle, { ...SKILLS[level], mistakes: 0 }, random);
        const result = applyBattle(ebb, battle, command);
        assert.ok(result.ok);
        battle = result.battle;
      }
      assert.ok(battle.winner, `round ${battle.round}`);
    });
  }
}

// Every named battle, so both stories, all abilities and all spells
for (const [name, { rules: story, state }] of Object.entries(battles)) {
  test(`${name}: plays legally, repeatably and without breaking the board`, () => {
    let battle = battleIn(state);
    for (let count = 0; count < 24 && !battle.winner; count++) {
      const command = chooseBattleCommand(story, battle, quick, random);
      if (count < 4)
        assert.deepEqual(chooseBattleCommand(story, structuredClone(battle), quick, random), command);
      const result = applyBattle(story, battle, command);
      assert.ok(result.ok);
      battle = result.battle;
      const standing = battle.squads.filter(isStanding);
      assert.equal(new Set(standing.map(({ hex }) => hexKey(hex))).size, standing.length);
      assert.ok(battle.squads.every(({ health, shield, power }) => health >= 0 && shield >= 0 && power >= 0));
    }
  });
}

test("draws no barrier where it keeps nobody away", () => {
  // The enemy stands on the other side of a wide board
  const ground = { rules: ebb, board: readMap(shoals), attacker: "saltorder", defender: "league" };
  const start = battleIn(battleOf([at("saltorder.liner", 1, 3)], [at("league.dockhand", 11, 3)], {}, ground));
  let battle = start;
  while (battle.active === "a1") {
    const command = chooseBattleCommand(ebb, battle, quick, random);
    assert.notEqual(command.type, "useAbility");
    const result = applyBattle(ebb, battle, command);
    assert.ok(result.ok);
    battle = result.battle;
  }
});

test("the AI goes for the circle when it is empty, and an enemy who is not in it can wait", () => {
  const start = battleOf([at("welder", 0, 2)], [at("welder", 4, 4)]);
  const battle = battleIn(start);
  const goal = { hexes: [hexKey(fromOffset(2, 2))], needed: 1, points: { attacker: 0, defender: 0 } };
  const { after } = turnOf({ ...start, battle: { ...battle, goal } });
  assert.deepEqual(after.squads.find(({ id }) => id === "a1")?.hex, fromOffset(2, 2));
});

test("with several circles the AI goes for one that is not held yet", () => {
  const start = battleOf([at("welder", 0, 0), at("welder", 2, 0)], [at("welder", 4, 4)]);
  const battle = battleIn(start);
  const hexes = [0, 2, 4].map((row) => hexKey(fromOffset(2, row)));
  const goal = { hexes, needed: 2, points: { attacker: 0, defender: 0 } };
  const { after } = turnOf({ ...start, battle: { ...battle, goal } });
  // On its way up to the middle one: the one above has somebody already
  assert.deepEqual(after.squads.find(({ id }) => id === "a1")?.hex, fromOffset(1, 2));
});
