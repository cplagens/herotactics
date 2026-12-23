import assert from "node:assert/strict";
import { test } from "node:test";
import { activeFaction, legalCommands, revealsNothing } from "../../../src/core/apply.ts";
import type { BattleState } from "../../../src/core/battle/state.ts";
import { fromOffset } from "../../../src/core/hex.ts";
import { readMap } from "../../../src/core/map.ts";
import type { GameState } from "../../../src/core/state.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import { RECOVERY } from "../../../src/core/world/clash.ts";
import { deploy } from "../../../src/core/world/deploy.ts";
import { purseOf } from "../../../src/core/world/economy.ts";
import { heroPath } from "../../../src/core/world/move.ts";
import type { Guard } from "../../../src/core/world/state.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, go, heroOf, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const closeBattle = { type: "closeBattle" } as const;
const endDay = { type: "endDay" } as const;
const battleOf = ({ battle }: GameState): BattleState => {
  assert.ok(battle);
  return battle;
};
const guardOf = (state: GameState): Guard => {
  const [guard] = worldOf(state).guards;
  assert.ok(guard);
  return guard;
};
/** The hero has walked up to the guards on 0, 5 and attacks them. */
const attacked = (start = yard()) => act(start, go(start, 0, 5));
/** The battle is over, with this health for some of the squads. */
const decided = (state: GameState, winner: "attacker" | "defender", health: Record<string, number>) => ({
  ...state,
  battle: {
    ...battleOf(state),
    winner,
    squads: battleOf(state).squads.map((squad) => ({ ...squad, health: health[squad.id] ?? squad.health })),
  },
});

test("entering the hex of guards starts a battle, and the hero waits before it", () => {
  const hurt = withHero(yard(), { health: 20 });
  const { state, events } = attacked(hurt);
  const [moved, began] = events;
  assert.ok(moved?.type === "heroMoved" && began?.type === "battleStarted");
  assert.deepEqual([began.against, began.hex], ["strays", fromOffset(0, 5)]);
  assert.deepEqual([heroOf(state).hex, heroOf(state).moves], [moved.path.at(-1), 3]);
  const { sides, squads } = battleOf(state);
  assert.deepEqual(sides, { attacker: "amber", defender: "strays" });
  assert.deepEqual(
    squads.map(({ unit }) => unit),
    ["foreman", "welder", "slinger", "welder", "slinger"],
  );
  assert.equal(squads[0]?.health, 20);
  assert.equal(revealsNothing(events), false);
  assert.equal(refused(state, endDay), "battleRuns");
  assert.equal(refused(state, closeBattle), "battleRuns");
  assert.equal(refused(hurt, closeBattle), "noBattle");
});

test("nobody gets past guards without a fight", () => {
  const start = yard();
  const past = withHero(start, { hex: fromOffset(0, 4) });
  const path = heroPath(mini, worldOf(past), heroOf(past), fromOffset(1, 5));
  assert.ok(
    path && !path.hexes.some((hex) => hex.q === guardOf(past).hex.q && hex.r === guardOf(past).hex.r),
  );
  const through = [fromOffset(0, 4), fromOffset(0, 5), fromOffset(1, 5)];
  assert.equal(refused(past, { type: "moveHero", hero: FOREMAN, path: through }), "noWay");
  assert.equal(refused(withHero(past, { moves: 0 }), go(past, 0, 5)), "noMoves");
});

test("a victory: the routed come back with 1 health, the hero enters and finds something", () => {
  const { state } = attacked();
  const [welder, slinger] = heroOf(state).squads;
  assert.ok(welder && slinger);
  const won = decided(state, "attacker", { [welder.id]: 0, [slinger.id]: 5 });
  assert.equal(activeFaction(won), "amber");
  assert.deepEqual(legalCommands(mini, won, "amber"), [closeBattle]);
  const { state: after, events } = act(won, closeBattle);
  assert.deepEqual(events[0], {
    type: "battleSettled",
    faction: "amber",
    hero: FOREMAN,
    won: true,
    lost: [],
    reward: { credits: 15 },
  });
  assert.deepEqual([after.battle, worldOf(after).clash, worldOf(after).guards], [null, null, []]);
  assert.deepEqual(
    heroOf(after).squads.map(({ health }) => health),
    [1, 5],
  );
  assert.deepEqual([heroOf(after).hex, heroOf(after).moves], [fromOffset(0, 5), 3]);
  assert.equal(purseOf(worldOf(after), "amber").credits, 35);
});

test("a retreat: the routed are gone, the guards keep their wounds and recover", () => {
  const { state } = attacked();
  const [welder, slinger] = heroOf(state).squads;
  const [first, second] = guardOf(state).squads;
  assert.ok(welder && slinger && first && second);
  const lost = decided(state, "defender", { [welder.id]: 0, [slinger.id]: 5, [first.id]: 2, [second.id]: 0 });
  const { state: after, events } = act(lost, closeBattle);
  assert.ok(events[0]?.type === "battleSettled");
  assert.deepEqual([events[0].won, events[0].lost, events[0].reward], [false, ["welder"], {}]);
  // They still learn from the routed slingers, who had 12 health
  assert.deepEqual(heroOf(after).squads, [{ ...slinger, health: 5, experience: 12 }]);
  assert.deepEqual(heroOf(after).hex, heroOf(state).hex);
  assert.deepEqual(guardOf(after).squads, [{ ...first, health: 2 }]);
  // 34 % of 20
  assert.equal(guardOf(act(after, endDay).state).squads[0]?.health, 9);
});

test("a routed hero is away for some days and comes back into the city", () => {
  const { state } = attacked();
  const [welder, slinger] = heroOf(state).squads;
  assert.ok(welder && slinger);
  const lost = decided(state, "defender", { [FOREMAN]: 0, [welder.id]: 0, [slinger.id]: 0 });
  const { state: after, events } = act(lost, closeBattle);
  assert.deepEqual(events[1], {
    type: "heroRouted",
    faction: "amber",
    hero: FOREMAN,
    unit: "foreman",
    days: RECOVERY,
  });
  assert.deepEqual(worldOf(after).heroes, []);
  let now = after;
  for (let day = 1; day < RECOVERY; day++) now = act(now, endDay).state;
  assert.deepEqual([worldOf(now).heroes.length, worldOf(now).away[0]?.days], [0, 1]);
  const back = act(now, endDay);
  assert.ok(back.events.some(({ type }) => type === "heroReturned"));
  const hero = heroOf(back.state);
  // 34 % of 24, from their first night at home
  assert.deepEqual([hero.hex, hero.moves, hero.health, hero.squads], [fromOffset(1, 2), 6, 9, []]);
});

test("others learn nothing of a battle, and of guards only once they have seen them", () => {
  const start = yard({ amber: "human", violet: "human" });
  const { state } = attacked(start);
  const [amber, violet] = [viewFor(mini, state, "amber"), viewFor(mini, state, "violet")];
  assert.ok(amber.battle);
  assert.equal(violet.battle, null);
  assert.deepEqual([worldOf(amber).guards.length, worldOf(violet).guards.length], [1, 0]);
  assert.ok(viewFor(mini, state, "strays").battle);
});

test("fighters stand in front, everyone on ground of their own that leads to the enemy", () => {
  const [map] = mini.maps;
  assert.ok(map);
  const board = readMap(map);
  const army = ["slinger", "welder", "welder", "slinger", "welder", "welder", "slinger"];
  const squads = army.map((unit, index) => ({ id: `x${index}`, unit, health: 5 }));
  const columns = (side: "attacker" | "defender") =>
    deploy(mini, board, side, squads).map(({ hex }) => hex.q + Math.floor(hex.r / 2));
  assert.deepEqual(columns("attacker").slice(1, 3), [1, 1]);
  assert.deepEqual(columns("defender").slice(1, 3), [3, 3]);
  const placed = deploy(mini, board, "attacker", squads);
  assert.deepEqual(
    placed.map(({ id }) => id),
    squads.map(({ id }) => id),
  );
  assert.equal(new Set(placed.map(({ hex }) => `${hex.q},${hex.r}`)).size, army.length);
});
