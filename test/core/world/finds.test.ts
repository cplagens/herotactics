// On the yard of `mini`: a crate on 5, 5 and a pod on 5, 1.
import assert from "node:assert/strict";
import { test } from "node:test";
import { activeFaction, legalCommands, revealsNothing } from "../../../src/core/apply.ts";
import type { GameState } from "../../../src/core/state.ts";
import { viewFor } from "../../../src/core/visibility.ts";
import { purseOf } from "../../../src/core/world/economy.ts";
import { findOf } from "../../../src/core/world/finds.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, go, heroOf, hexes, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const choose = (choice: string) => ({ type: "choose", hero: FOREMAN, choice }) as const;
const at = (column: number, row: number): GameState => {
  const [hex] = hexes([column, row]);
  assert.ok(hex);
  return withHero(yard(), { hex });
};
const chances = (state: GameState) =>
  legalCommands(mini, state, activeFaction(state) ?? "").flatMap((command) =>
    command.type === "choose" ? [command.choice] : [],
  );

test("whoever stands on a find has its choices, nobody else", () => {
  assert.deepEqual(chances(yard()), []);
  assert.equal(refused(yard(), choose("rest")), "nothingHere");
  assert.deepEqual(chances(at(5, 5)), ["force", "study", "rest"]);
  assert.equal(refused(at(5, 5), choose("wake")), "nothingHere");
  // Walking there does not choose anything
  const arrived = act(withHero(at(4, 4), { moves: 6 }), go(at(4, 4), 5, 5)).state;
  assert.deepEqual(chances(arrived), ["force", "study", "rest"]);
});

test("a choice takes and gives, then the find is gone", () => {
  const before = at(5, 5);
  const { state, events } = act(before, choose("force"));
  assert.equal(purseOf(worldOf(state), "amber").parts, 5);
  // Half of 24, 20 and 12
  const { health, squads } = heroOf(state);
  assert.deepEqual([health, squads.map((squad) => squad.health)], [12, [10, 6]]);
  assert.deepEqual(chances(state), []);
  assert.equal(findOf(worldOf(state), heroOf(state)), undefined);
  assert.deepEqual(
    events.map(({ type }) => type),
    ["findUsed"],
  );
  assert.ok(revealsNothing(events));
});

test("harm never takes the last point, and healing never gives more than there was", () => {
  const weak = withHero(at(5, 5), {
    health: 3,
    squads: [{ id: "a", unit: "welder", health: 1, experience: 0 }],
  });
  const hurt = heroOf(act(weak, choose("force")).state);
  assert.deepEqual([hurt.health, hurt.squads[0]?.health], [1, 1]);
  const healed = heroOf(act(weak, choose("rest")).state);
  assert.deepEqual([healed.health, healed.squads[0]?.health], [15, 11]);
  assert.equal(heroOf(act(at(5, 5), choose("rest")).state).health, 24);
});

test("experience for all, and new ground cannot be taken back", () => {
  const { state, events } = act(at(5, 5), choose("study"));
  const { experience, squads } = heroOf(state);
  assert.deepEqual([experience, squads.map((squad) => squad.experience)], [30, [30, 30]]);
  assert.equal(purseOf(worldOf(state), "amber").credits, 15);
  assert.ok(!revealsNothing(events));
  const known = (one: GameState) => worldOf(one).explored.amber?.length ?? 0;
  assert.ok(known(state) > known(at(5, 5)));
  // Too poor for it: the others remain
  const poor = at(5, 5);
  const broke = { ...poor, world: { ...worldOf(poor), purses: { amber: { credits: 4 } } } };
  assert.deepEqual(chances(broke), ["force", "rest"]);
  assert.equal(refused(broke, choose("study")), "tooPoor");
});

test("a squad comes along as long as there is room", () => {
  const { state } = act(at(5, 1), choose("wake"));
  const joined = heroOf(state).squads.at(-1);
  assert.deepEqual([joined?.unit, joined?.health, heroOf(state).squads.length], ["slinger", 12, 3]);
  assert.equal(new Set(heroOf(state).squads.map(({ id }) => id)).size, 3);
  const squads = Array.from({ length: 6 }, (_, index) => ({
    ...{ id: `x${index}`, unit: "welder", health: 20, experience: 0 },
  }));
  const full = withHero(at(5, 1), { squads });
  assert.equal(refused(full, choose("wake")), "armyFull");
  assert.deepEqual(chances(full), ["strip"]);
});

test("guards come first, and nobody knows of a find on unexplored ground", () => {
  const state = at(5, 5);
  const [guard] = worldOf(state).guards;
  const [hex] = hexes([5, 5]);
  assert.ok(guard && hex);
  const held = { ...state, world: { ...worldOf(state), guards: [{ ...guard, hex }] } };
  assert.equal(refused(held, choose("rest")), "nothingHere");
  const seen = (one: GameState) => viewFor(mini, one, "amber").world?.finds.map(({ find }) => find);
  assert.deepEqual(seen(yard()), []);
  assert.deepEqual(seen(state), ["crate"]);
});
