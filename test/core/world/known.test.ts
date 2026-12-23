// What a faction knows of places it cannot see right now, and what it hears of others.
import assert from "node:assert/strict";
import { test } from "node:test";
import { legalCommands, revealsNothing } from "../../../src/core/apply.ts";
import { fromOffset, sameHex } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor, viewFor } from "../../../src/core/visibility.ts";
import { explore } from "../../../src/core/world/sight.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, go, heroOf, hexes, withHero, worldOf, yard } from "../../fixtures/world.ts";

const PILOT = "s4";
const endDay = { type: "endDay" } as const;
const vault = fromOffset(7, 4);
const ownerSeenBy = (state: GameState, faction: string) =>
  worldOf(viewFor(mini, state, faction)).outposts.find(({ hex }) => sameHex(hex, vault))?.owner;

/** Amber has seen the vault and gone home, now it is the turn of violet, right beside it. */
function vaultLeft(): GameState {
  const start = yard({ amber: "human", violet: "ai" });
  assert.equal(heroOf(start, PILOT).faction, "violet");
  const there = withHero(start, { hex: fromOffset(5, 4) });
  const gone = withHero(there, { hex: fromOffset(1, 2) });
  const theirs = act(gone, endDay).state;
  return withHero(theirs, { hex: fromOffset(8, 4) }, PILOT);
}

test("who holds a place now is only known to those who see it", () => {
  const start = vaultLeft();
  assert.equal(ownerSeenBy(start, "amber"), null);
  const { state, events } = act(start, go(start, 7, 4, PILOT));
  assert.deepEqual([ownerSeenBy(state, "amber"), ownerSeenBy(state, "violet")], [null, "violet"]);
  assert.deepEqual(eventsFor(mini, start, events, "amber"), []);
  // Another look, and it is no secret any more
  const again = withHero(act(state, endDay).state, { hex: fromOffset(5, 4) });
  assert.equal(ownerSeenBy(again, "amber"), "violet");
});

test("whoever loses a place knows it", () => {
  const start = vaultLeft();
  const mine = {
    ...worldOf(start),
    outposts: worldOf(start).outposts.map((one) => ({ ...one, owner: "amber" })),
  };
  const held = { ...start, world: explore(mini, mine, "amber") };
  const { state, events } = act(held, go(held, 7, 4, PILOT));
  assert.equal(ownerSeenBy(state, "amber"), "violet");
  assert.ok(eventsFor(mini, held, events, "amber").some(({ type }) => type === "outpostTaken"));
});

test("a walk past someone else is told as far as it is in sight", () => {
  const start = withHero(vaultLeft(), { hex: fromOffset(5, 4) });
  const far = withHero(start, { hex: fromOffset(9, 4) }, PILOT);
  const walk = { type: "moveHero", hero: PILOT, path: hexes([9, 4], [8, 4], [8, 5]) } as const;
  const [event] = eventsFor(mini, far, act(far, walk).events, "amber");
  assert.ok(event?.type === "heroMoved");
  assert.deepEqual(event.path[0], fromOffset(8, 4));
});

test("guards beaten by others stay on the map until somebody looks again", () => {
  const start = yard();
  const without: GameState = { ...start, world: { ...worldOf(start), guards: [], cities: [] } };
  const hidden = withHero(without, { hex: fromOffset(5, 4) });
  // Seen from the start, but not in sight from there. No city keeps watch
  assert.equal(worldOf(viewFor(mini, hidden, "amber")).guards.length, 1);
  const near = withHero(hidden, { hex: fromOffset(3, 5), moves: 6 });
  assert.equal(worldOf(viewFor(mini, near, "amber")).guards.length, 0);
});

test("a view of a view is the same, and what it allows the game accepts", () => {
  const start = withHero(vaultLeft(), { hex: fromOffset(6, 5) }, PILOT);
  const view = viewFor(mini, start, "violet");
  assert.deepEqual(viewFor(mini, view, "violet").world, view.world);
  for (const command of legalCommands(mini, view, "violet")) act(start, command);
});

test("a look at something that has changed cannot be taken back", () => {
  const start = yard();
  const known = act(start, go(start, 1, 3)).state;
  const back = act(known, go(known, 1, 2));
  assert.equal(revealsNothing(back.events), true);
  const world = worldOf(known);
  const changed: GameState = {
    ...known,
    world: { ...world, remembered: { amber: { ...worldOf(known).remembered.amber, guards: [] } as never } },
  };
  assert.equal(revealsNothing(act(changed, go(changed, 1, 2)).events), false);
});
