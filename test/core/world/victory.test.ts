import assert from "node:assert/strict";
import { test } from "node:test";
import { activeFaction, legalCommands } from "../../../src/core/apply.ts";
import { fromOffset, sameHex } from "../../../src/core/hex.ts";
import { readSave, toSave } from "../../../src/core/save.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor } from "../../../src/core/visibility.ts";
import { EXILE } from "../../../src/core/world/victory.ts";
import { endTexts } from "../../../src/ui/world/endScreen.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, FOREMAN, hexes, refused, withHero, worldOf, yard } from "../../fixtures/world.ts";

const PILOT = "s4";
const endDay = { type: "endDay" } as const;
const take = { type: "moveHero", hero: FOREMAN, path: hexes([9, 3], [10, 2]) } as const;
/** The city of violet stands open, its hero is somewhere else. */
function open(): GameState {
  const near = withHero(yard({ amber: "human", violet: "human" }), { hex: fromOffset(9, 3) });
  return withHero(near, { hex: fromOffset(11, 5) }, PILOT);
}
const without = (state: GameState, id: string): GameState => {
  const world = worldOf(state);
  return { ...state, world: { ...world, heroes: world.heroes.filter((hero) => hero.id !== id) } };
};

test("without a city a faction has some days, and then it is out and the last one has won", () => {
  let { state } = act(open(), take);
  assert.equal(worldOf(state).winner, null);
  // Whoever has a hero left can still turn it around
  for (let day = 1; day <= EXILE; day++) {
    state = act(act(state, endDay).state, endDay).state;
    assert.deepEqual([worldOf(state).winner, worldOf(state).exile.violet], [null, day]);
  }
  const { state: over, events } = act(state, endDay);
  assert.deepEqual(events, [
    { type: "factionFell", faction: "violet" },
    { type: "gameWon", faction: "amber" },
  ]);
  assert.deepEqual([worldOf(over).winner, worldOf(over).factions], ["amber", ["amber"]]);
  assert.ok(worldOf(over).heroes.every(({ faction }) => faction === "amber"));
  assert.deepEqual(eventsFor(mini, state, events, "violet"), events);
  assert.deepEqual([activeFaction(over), legalCommands(mini, over, "amber")], [null, []]);
  assert.equal(refused(over, endDay), "gameOver");
  assert.equal(endTexts(mini, worldOf(over), "amber").title, "Victory!");
  assert.ok(endTexts(mini, worldOf(over), "violet").texts[0]?.includes(String(EXILE)));
  assert.ok(readSave(mini, JSON.parse(JSON.stringify(toSave(mini, over, null)))).ok);
});

test("a city taken back in time saves a faction", () => {
  const taken = act(open(), take).state;
  // The conqueror goes home, the pilot returns
  const gone = withHero(act(taken, endDay).state, { hex: fromOffset(1, 2) });
  const back = withHero(gone, { hex: fromOffset(9, 3) }, PILOT);
  // One squad of the simplest kind defends even a city without any buildings
  const attacked = act(back, { ...take, hero: PILOT }).state;
  assert.ok(attacked.battle);
  const won = { ...attacked, battle: { ...attacked.battle, winner: "attacker" as const } };
  const { state } = act(won, { type: "closeBattle" });
  assert.ok(
    worldOf(state).cities.some(
      ({ hex, faction }) => sameHex(hex, take.path[1] ?? hex) && faction === "violet",
    ),
  );
  assert.equal(worldOf(act(act(state, endDay).state, endDay).state).exile.violet, 0);
});

test("neither city nor hero: out at once", () => {
  const { state, events } = act(without(open(), PILOT), take);
  assert.equal(worldOf(state).winner, "amber");
  assert.ok(events.some(({ type }) => type === "factionFell"));
  assert.equal(
    endTexts(mini, worldOf(state), "violet").texts[0],
    "You have neither a city nor a hero left who could take one.",
  );
});

test("whoever plays alone goes on for ever", () => {
  const alone = yard();
  const bare = { ...alone, world: { ...worldOf(alone), cities: [], heroes: [] } };
  assert.equal(worldOf(act(bare, endDay).state).winner, null);
});
