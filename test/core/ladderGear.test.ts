import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset } from "../../src/core/hex.ts";
import { dismiss, findLadder, type LadderState, recruit, startLadder } from "../../src/core/ladder.ts";
import { ladderBattle } from "../../src/core/ladderBattle.ts";
import { armedUnit, buy, gearOf, give, waresOf } from "../../src/core/ladderGear.ts";
import { readLadder } from "../../src/core/ladderRead.ts";
import { itemOf, kindOf, unitDef } from "../../src/core/rules.ts";
import type { LadderDef } from "../../src/story/types.ts";
import { at, battleOf, play } from "../fixtures/battle.ts";
import mini from "../fixtures/stories/mini/story.ts";

const base = findLadder(mini, "roster") as LadderDef;
const def: LadderDef = { ...base, refund: 50 };
const rich = { credits: 500, parts: 9 };
const start: LadderState = {
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 }),
  ...{ purse: rich, won: 1 },
};
const army = recruit(mini, def, recruit(mini, def, start, "welder", 0), "slinger", 0);

test("each piece is sold once, from its battle on, for its price", () => {
  const wares = (state: LadderState) => waresOf(mini, def, state).map(({ id }) => id);
  assert.deepEqual(wares({ ...army, won: 0 }), ["clamp"]);
  assert.deepEqual(wares(army), ["clamp", "scope"]);
  const after = buy(mini, def, army, "clamp");
  assert.equal(after.purse.credits, (army.purse.credits ?? 0) - 10);
  assert.deepEqual(wares(after), ["scope"]);
  assert.throws(() => buy(mini, def, after, "clamp"), /not for sale/);
  assert.throws(() => buy(mini, def, { ...army, purse: {} }, "clamp"), /Too little/);
});

test("a squad carries one piece, and a piece has one carrier", () => {
  let state = buy(mini, def, buy(mini, def, army, "clamp"), "scope");
  assert.throws(() => give(mini, state, "scope", "a1"), /cannot carry/, "only for whoever shoots");
  state = give(mini, state, "clamp", "a2");
  state = give(mini, state, "scope", "a2");
  assert.deepEqual(state.gear, { clamp: null, scope: "a2" });
  state = give(mini, state, "clamp", "a1");
  assert.equal(gearOf(state, "a1"), "clamp");
  // Whoever leaves takes nothing along, and whoever comes next inherits nothing
  const left = dismiss(mini, def, state, "a1");
  assert.deepEqual(left.gear, { clamp: null, scope: "a2" });
});

test("what a squad carries counts in battle, and only for it", () => {
  const state = give(mini, buy(mini, def, army, "clamp"), "clamp", "a1");
  const [welder, carrier] = [
    unitDef(mini, "welder"),
    unitDef(mini, armedUnit(state, { id: "a1", unit: "welder" })),
  ];
  assert.equal(carrier.attack, welder.attack + 2);
  assert.equal(carrier.initiative, 0, "never below 0");
  assert.deepEqual(carrier.abilities, [...(welder.abilities ?? []), { use: "pull", distance: 1, range: 2 }]);
  const { battle } = ladderBattle(mini, def, state);
  const units = battle?.squads.filter(({ side }) => side === "attacker").map(({ unit }) => unit) ?? [];
  assert.deepEqual(units.map(kindOf), ["welder", "slinger"]);
  assert.deepEqual(units.map(itemOf), ["clamp", null]);
  assert.throws(() => unitDef(mini, "welder+nothing"), /Unknown item/);
});

test("equipment survives storage, and nonsense in it costs only that piece", () => {
  const state = give(mini, buy(mini, def, army, "clamp"), "clamp", "a1");
  assert.deepEqual(readLadder(mini, def, JSON.parse(JSON.stringify(state))), state);
  const odd = { ...state, gear: { clamp: "a9", scope: "a1", anvil: "a2" } };
  assert.deepEqual(readLadder(mini, def, odd)?.gear, { clamp: null, scope: null });
  // From before there was any
  const { gear, ...old } = state;
  assert.ok(gear);
  assert.deepEqual(readLadder(mini, def, old)?.squads, old.squads);
});

test("a piece can cost something else than the others, and lets its carrier do more", () => {
  const later = { ...army, won: 2 };
  assert.throws(() => buy(mini, def, { ...later, purse: { credits: 500 } }, "coil"), /Too little/);
  const bought = buy(mini, def, later, "coil");
  assert.deepEqual(bought.purse, { ...later.purse, parts: (later.purse.parts ?? 0) - 1 });
  const state = give(mini, bought, "coil", "a1");
  const [squad] = state.squads;
  assert.ok(squad);
  const unit = armedUnit(state, squad);
  assert.deepEqual(unitDef(mini, unit).abilities, [{ use: "push", range: 1, distance: 2, reload: 1 }]);
  // Ready from the beginning, like those of the unit
  const { battle } = ladderBattle(mini, def, state);
  assert.deepEqual(battle?.squads.find(({ id }) => id === "a1")?.reload, [0]);
  const fought = play(battleOf([at(unit, 0, 2)], [at("welder", 1, 2)]), {
    ...{ type: "useAbility", squad: "a1", ability: 0 },
    target: fromOffset(1, 2),
  });
  assert.equal(fought.events[0]?.type, "squadShoved");
});
