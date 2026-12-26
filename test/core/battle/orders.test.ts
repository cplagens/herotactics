// Orders (GAME_DESIGN §6): once in a battle, for everybody they fit, and the turn goes on. The factions of `mini` have none,
// so each test gives them one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ordersNow } from "../../../src/ai/battle/order.ts";
import { apply } from "../../../src/core/apply.ts";
import { legalBattleCommands } from "../../../src/core/battle/apply.ts";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { orderOf } from "../../../src/core/battle/orders.ts";
import { findSquad, type Squad } from "../../../src/core/battle/state.ts";
import { battleEvents } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { Rules } from "../../../src/core/rules.ts";
import type { GameState } from "../../../src/core/state.ts";
import type { FactionDef } from "../../../src/story/types.ts";
import { onlyEnd } from "../../../src/ui/battle/choice.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, rules as mini } from "../../fixtures/battle.ts";

type OrderDef = Uses<NonNullable<FactionDef["orders"]>[number]>;
type Uses<Order> = Order extends unknown ? Omit<Order, "id"> : never;

const give = { type: "giveOrder", squad: "a1" } as const;
const withOrder = (order: OrderDef): Rules => ({
  ...mini,
  factions: mini.factions.map((faction) => ({
    ...faction,
    orders: [{ id: "all-hands", ...order } as NonNullable<FactionDef["orders"]>[number]],
  })),
});
/** Two welders beside each other, and one alone, against two: the first enemy stands beside a1. */
function start(change: Readonly<Record<string, Partial<Squad>>> = {}): GameState {
  const state = battleOf(
    [at("welder", 1, 2), at("welder", 0, 2), at("welder", 4, 0)],
    [at("welder", 2, 2), at("welder", 0, 4)],
    change,
  );
  assert.ok(state.battle);
  return { ...state, battle: { ...state.battle, active: "a1", orders: { attacker: 1, defender: 1 } } };
}
function given(order: OrderDef, state = start()) {
  const result = apply(withOrder(order), state, give);
  assert.ok(result.ok, result.ok ? "" : result.reason);
  const { battle } = result.state;
  assert.ok(battle && state.battle);
  const events = battleEvents(result.events);
  // The display works everything out from the events
  assert.deepEqual(events.reduce(afterEvent, state.battle), battle);
  const each = (value: (squad: Squad) => unknown) => battle.squads.map(value);
  return { battle, events, each, state: result.state };
}

test("an order counts once, and the turn goes on", () => {
  const { battle, state } = given({ use: "shield", amount: 5 });
  assert.equal(battle.active, "a1");
  assert.equal(battle.moved, false);
  assert.deepEqual(battle.orders, { attacker: 0, defender: 1 });
  const again = apply(withOrder({ use: "shield", amount: 9 }), state, give);
  assert.deepEqual(again.ok ? "" : again.reason, "noOrder");
});

test("a wall of shields needs somebody beside", () => {
  const { each } = given({ use: "shield", amount: 5 });
  assert.deepEqual(
    each(({ shield }) => shield),
    [5, 5, 0, 0, 0],
  );
});

test("only the own ones who are hurt are healed, up to full health", () => {
  const { each } = given(
    { use: "heal", amount: 6 },
    start({ a1: { health: 18 }, a3: { health: 5 }, d1: { health: 3 } }),
  );
  assert.deepEqual(
    each(({ health }) => health),
    [20, 20, 11, 3, 20],
  );
});

test("enemies beside an own squad are struck, whatever their armour", () => {
  const { each } = given({ use: "strike", harm: 4 });
  assert.deepEqual(
    each(({ health }) => health),
    [20, 20, 20, 16, 20],
  );
});

test("an order can decide the battle", () => {
  const { battle, events } = given(
    { use: "strike", harm: 4 },
    start({ d1: { health: 2 }, d2: { health: 0 } }),
  );
  assert.equal(battle.winner, "attacker");
  assert.equal(events.at(-1)?.type, "battleEnded");
});

test("poison gets into wounds only", () => {
  const { each } = given({ use: "poison", amount: 2, turns: 3 }, start({ d2: { health: 9 } }));
  assert.deepEqual(
    each(({ poison }) => poison),
    [null, null, null, null, { damage: 2, turns: 3 }],
  );
});

test("the ground burns below every enemy, and leaving it in time costs nothing", () => {
  const { battle, each } = given({ use: "burn", harm: 5, rounds: 1 });
  const places = [fromOffset(2, 2), fromOffset(0, 4)].map(hexKey);
  assert.deepEqual(Object.keys(battle.fires).sort(), places.sort());
  assert.deepEqual(
    each(({ health }) => health),
    [20, 20, 20, 20, 20],
  );
});

test("everything is loaded again", () => {
  const state = battleOf([at("chemist", 1, 2)], [at("welder", 4, 4)]);
  assert.ok(state.battle);
  const [chemist] = state.battle.squads;
  assert.ok(chemist && chemist.reload.length > 0);
  const tired = { ...chemist, reload: chemist.reload.map(() => 2) };
  const battle = {
    ...state.battle,
    active: "a1",
    orders: { attacker: 1, defender: 1 },
    squads: state.battle.squads.map((squad) => (squad.id === "a1" ? tired : squad)),
  };
  const after = given({ use: "reload" }, { ...state, battle });
  assert.ok(findSquad(after.battle, "a1")?.reload.every((turns) => turns === 0));
});

test("an order that would do nothing is not offered, and none keeps a turn from ending by itself", () => {
  const { battle } = start();
  assert.ok(battle);
  const offered = (order: OrderDef) =>
    legalBattleCommands(withOrder(order), battle).some(({ type }) => type === "giveOrder");
  assert.equal(offered({ use: "heal", amount: 5 }), false);
  assert.equal(offered({ use: "strike", harm: 5 }), true);
  assert.ok(!legalBattleCommands(mini, battle).some(({ type }) => type === "giveOrder"));
  assert.deepEqual(onlyEnd([give, { type: "endTurn", squad: "a1" }]), { type: "endTurn", squad: "a1" });
});

test("the preview tells what becomes of each one", () => {
  const rules = withOrder({ use: "shield", amount: 5 });
  const seen = foresee(rules, start(), give);
  assert.ok(seen.ok);
  assert.equal(seen.events.filter(({ event }) => event.type === "squadShielded").length, 2);
});

test("the AI waits for a good moment, but not forever", () => {
  const strike = withOrder({ use: "strike", harm: 5 });
  const { battle } = start();
  assert.ok(battle);
  // One of two enemies is beside somebody
  assert.equal(ordersNow(strike, battle), false);
  assert.equal(ordersNow(strike, { ...battle, round: 4 }), true);
});

test("whoever is told to guard takes less until the next turn", () => {
  const { battle, events } = given({ use: "guard" });
  assert.deepEqual(
    battle.squads.map(({ defending }) => defending),
    [true, true, true, false, false],
  );
  assert.equal(events.filter(({ type }) => type === "squadDefended").length, 3);
});

test("enemies beside an own squad are pushed away from it, whatever waits there", () => {
  const { battle, events } = given({ use: "repel", distance: 1 });
  const before = start().battle;
  assert.ok(before);
  // Only d1 stands beside somebody
  assert.notDeepEqual(findSquad(battle, "d1")?.hex, findSquad(before, "d1")?.hex);
  assert.deepEqual(findSquad(battle, "d2")?.hex, findSquad(before, "d2")?.hex);
  assert.deepEqual(events[1]?.type === "squadShoved" && [events[1].squad, events[1].target], ["a1", "d1"]);
});

test("a side gives the order it has brought, or else the first of its faction", () => {
  const rules = {
    factions: [
      {
        id: "amber",
        orders: [
          { id: "one", use: "reload" as const },
          { id: "two", use: "guard" as const },
        ],
      },
    ],
  };
  const { battle } = start();
  assert.ok(battle);
  const brought = (attacker: string | null) =>
    orderOf(rules, { ...battle, calls: { attacker, defender: null } }, "attacker")?.id;
  assert.deepEqual([brought("two"), brought(null), brought("gone")], ["two", "one", "one"]);
  assert.equal(orderOf(rules, battle, "defender"), null);
});
