// Heroes against each other, and cities that change hands. The pilot (violet, s4) lives at 10, 2 in a city without
// anyone to hire, so without a militia.
import assert from "node:assert/strict";
import { test } from "node:test";
import { activeFaction, legalCommands, revealsNothing } from "../../../src/core/apply.ts";
import type { BattleState } from "../../../src/core/battle/state.ts";
import { fromOffset, sameHex } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor, viewFor } from "../../../src/core/visibility.ts";
import { FLIGHT, RECOVERY } from "../../../src/core/world/clash.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, go, heroOf, hexes, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const PILOT = "s4";
const closeBattle = { type: "closeBattle" } as const;
const endDay = { type: "endDay" } as const;
const both = () => yard({ amber: "human", violet: "ai" });
const battleOf = ({ battle }: GameState): BattleState => {
  assert.ok(battle);
  return battle;
};
/** The foreman stands before the pilot on open ground and attacks. */
function met(): GameState {
  const near = withHero(both(), { hex: fromOffset(8, 3) });
  return withHero(near, { hex: fromOffset(9, 3) }, PILOT);
}
const attack = { type: "moveHero", hero: FOREMAN, path: hexes([8, 3], [9, 3]) } as const;
const decided = (state: GameState, winner: "attacker" | "defender", health: Record<string, number>) => ({
  ...state,
  battle: {
    ...battleOf(state),
    winner,
    squads: battleOf(state).squads.map((squad) => ({ ...squad, health: health[squad.id] ?? squad.health })),
  },
});

test("whoever enters the hex of a rival attacks, and both lead their squads", () => {
  const start = met();
  const { state, events } = act(start, attack);
  assert.deepEqual(events.at(-1), {
    type: "battleStarted",
    faction: "amber",
    hero: FOREMAN,
    against: "violet",
    hex: fromOffset(9, 3),
  });
  assert.deepEqual(battleOf(state).sides, { attacker: "amber", defender: "violet" });
  assert.deepEqual(
    battleOf(state).squads.map(({ unit }) => unit),
    ["foreman", "welder", "slinger", "pilot", "welder"],
  );
  assert.ok(viewFor(mini, state, "violet").battle && viewFor(mini, state, "amber").battle);
  assert.ok(eventsFor(mini, start, events, "violet").some(({ type }) => type === "battleStarted"));
  assert.equal(refused(met(), { ...attack, path: hexes([8, 3], [9, 3], [10, 3]) }), "noWay");
});

test("a rival can attack in the middle of their turn, and goes on with it afterwards", () => {
  const theirs = act(met(), endDay).state;
  const { state } = act(theirs, { type: "moveHero", hero: PILOT, path: hexes([9, 3], [8, 3]) });
  assert.deepEqual(battleOf(state).sides, { attacker: "violet", defender: "amber" });
  const lost = decided(state, "defender", { [PILOT]: 5 });
  assert.equal(activeFaction(lost), "violet");
  const { state: after, events } = act(lost, closeBattle);
  assert.deepEqual([activeFaction(after), worldOf(after).day], ["violet", 1]);
  // Whoever has attacked in vain stays where they were
  assert.deepEqual([heroOf(after, PILOT).hex, heroOf(after, PILOT).health], [fromOffset(9, 3), 5]);
  const mine = eventsFor(mini, lost, events, "amber");
  assert.ok(mine[0]?.type === "battleSettled" && mine[0].won && mine[0].hero === FOREMAN);
});

test("a beaten defender leaves the map: soon back if they fled, later if they were routed", () => {
  const { state } = act(met(), attack);
  for (const [health, days] of [
    [4, FLIGHT],
    [0, RECOVERY],
  ] as const) {
    const { state: after, events } = act(decided(state, "attacker", { [PILOT]: health }), closeBattle);
    assert.deepEqual(heroOf(after).hex, fromOffset(9, 3));
    const [away] = worldOf(after).away;
    assert.deepEqual([away?.hero.id, away?.days, away?.hero.health], [PILOT, days, health]);
    const told = eventsFor(mini, state, events, "violet").map(({ type }) => type);
    assert.ok(told.includes("heroRouted") && told.includes("battleSettled"));
  }
});

test("a city without anyone in it is taken by entering, with its buildings, and both hear of it", () => {
  const near = withHero(both(), { hex: fromOffset(9, 3) });
  const empty = withHero(near, { hex: fromOffset(11, 5) }, PILOT);
  const { state, events } = act(empty, { type: "moveHero", hero: FOREMAN, path: hexes([9, 3], [10, 2]) });
  assert.equal(state.battle, null);
  assert.ok(events.some((event) => event.type === "cityTaken" && event.from === "violet"));
  assert.equal(revealsNothing(events), false);
  assert.deepEqual(
    worldOf(state).cities.map(({ faction }) => faction),
    ["amber", "amber"],
  );
  assert.ok(eventsFor(mini, empty, events, "violet").some(({ type }) => type === "cityTaken"));
  const known = worldOf(viewFor(mini, state, "violet")).cities;
  assert.equal(known.find(({ hex }) => sameHex(hex, fromOffset(10, 2)))?.faction, "amber");
});

test("citizens defend a city where squads can be hired, alone or beside a hero, and never come along", () => {
  const near = withHero(both(), { hex: fromOffset(2, 2), moves: 8 }, PILOT);
  const path = hexes([2, 2], [1, 2]);
  const theirs = act(near, endDay).state;
  const gone = withHero(theirs, { hex: fromOffset(5, 5) });
  const alone = act(gone, { type: "moveHero", hero: PILOT, path }).state;
  const defenders = (state: GameState) =>
    battleOf(state).squads.flatMap(({ side, unit }) => (side === "defender" ? [unit] : []));
  assert.deepEqual(defenders(alone), ["welder", "welder"]);
  const home = act(theirs, { type: "moveHero", hero: PILOT, path }).state;
  assert.deepEqual(defenders(home), ["foreman", "welder", "slinger", "welder", "welder"]);
  const held = act(decided(home, "defender", {}), closeBattle).state;
  assert.equal(heroOf(held).squads.length, 2);
  assert.equal(worldOf(held).cities[0]?.faction, "amber");
  const fallen = act(decided(alone, "attacker", {}), closeBattle).state;
  assert.equal(worldOf(fallen).cities[0]?.faction, "violet");
});

test("others see neither the battle nor who is in it", () => {
  const { state } = act(yard({ amber: "ai", violet: "human" }), go(yard(), 0, 5));
  assert.ok(state.battle);
  const view = viewFor(mini, state, "violet");
  assert.deepEqual([view.battle, worldOf(view).clash], [null, null]);
  assert.deepEqual(legalCommands(mini, view, "violet"), []);
});
