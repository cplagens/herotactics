// Battles that are over when a captain falls (GAME_DESIGN §6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { givesUp } from "../../../src/ai/battle/giveUp.ts";
import { appoint, isCaptain } from "../../../src/core/battle/captain.ts";
import { battleGame } from "../../../src/core/battle/fromStory.ts";
import { findSquad, startBattle } from "../../../src/core/battle/state.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, board, play, rules } from "../../fixtures/battle.ts";

const battle = startBattle(rules, {
  ...{ board, captains: { shield: 6 } },
  sides: {
    attacker: {
      faction: "amber",
      squads: [
        { id: "a1", ...at("slinger", 0, 2) },
        { id: "a2", ...at("welder", 1, 2), shield: 2 },
        { id: "a3", ...at("welder", 0, 4) },
      ],
    },
    defender: { faction: "violet", squads: [{ id: "d1", ...at("slinger", 4, 4) }] },
  },
});
const shieldOf = (state: typeof battle, id: string) => findSquad(state, id)?.shield;

test("the strongest of each side is captain, and begins with more shield", () => {
  assert.deepEqual(battle.captains?.ids, { attacker: "a2", defender: "d1" });
  assert.deepEqual(
    battle.squads.map(({ shield }) => shield),
    [0, 8, 0, 6],
  );
  assert.ok(battle.squads.filter((squad) => isCaptain(battle, squad)).length === 2);
});

test("somebody else can be appointed, and the shield goes along", () => {
  const after = appoint(battle, "a1");
  assert.ok(after);
  assert.equal(after.captains?.ids.attacker, "a1");
  assert.deepEqual([shieldOf(after, "a1"), shieldOf(after, "a2")], [6, 2]);
  assert.equal(appoint(battle, "a2"), null);
  assert.equal(appoint({ ...battle, captains: null }, "a1"), null);
});

test("the fall of a captain decides the battle, that of others does not", () => {
  const duel = (captain: string): GameState => {
    const state = battleOf([at("welder", 1, 2)], [at("slinger", 2, 2), at("slinger", 4, 4)], {
      a1: { health: 20 },
      d1: { health: 1, acted: true },
      d2: { acted: true },
    });
    assert.ok(state.battle);
    const captains = { shield: 0, ids: { attacker: "a1", defender: captain } };
    return { ...state, battle: { ...state.battle, captains, active: "a1" } };
  };
  const strike = { type: "attack", squad: "a1", target: "d1" } as const;
  const won = play(duel("d1"), strike);
  assert.equal(won.battle.winner, "attacker");
  assert.equal(won.events.at(-1)?.type, "battleEnded");
  assert.equal(play(duel("d2"), strike).battle.winner, null);
});

test("the AI does not give up while one blow can decide it", () => {
  const lost = battleOf([at("slinger", 0, 0)], [at("welder", 4, 4), at("welder", 4, 2), at("welder", 4, 0)], {
    a1: { health: 2 },
  }).battle;
  assert.ok(lost);
  const mine = { ...lost, active: "a1", round: 5 };
  assert.equal(givesUp(rules, mine), true);
  const captains = { shield: 0, ids: { attacker: "a1", defender: "d1" } };
  assert.equal(givesUp(rules, { ...mine, captains }), false);
});

test("a single battle of a story can have captains as well", () => {
  const [def] = rules.battles;
  assert.ok(def);
  const start = (more: object) =>
    battleGame(rules, { ...def, ...more }, { controllers: {}, difficulty: "easy", seed: 1 }).battle;
  assert.equal(start({})?.captains, null);
  assert.equal(start({ captains: { shield: 4 } })?.captains?.shield, 4);
});
