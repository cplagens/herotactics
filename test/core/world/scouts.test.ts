// Reports and rumours on the yard: the city of amber lies at 1, 2, the pilot (violet, s4) marches 8 hexes a day.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOffset, headingOf, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { eventsFor } from "../../../src/core/visibility.ts";
import type { WorldEvent } from "../../../src/core/world/commands.ts";
import { scoutReports } from "../../../src/core/world/scouts.ts";
import { inSight } from "../../../src/core/world/sight.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, withHero, worldOf, yard } from "../../fixtures/world.ts";

const PILOT = "s4";
const open = () => yard({ amber: "human", violet: "human" });
const pilotAt = (column: number, row: number, count = 0) =>
  withHero(
    open(),
    {
      hex: fromOffset(column, row),
      squads: Array.from({ length: count }, (_, index) => ({
        ...{ id: `y${index}`, unit: "welder", health: 20, experience: 0 },
      })),
    },
    PILOT,
  );
const report = (state: GameState) => scoutReports(mini, worldOf(state), "amber")[0];

test("an army that could soon stand before a city is reported, without its place", () => {
  const strong = report(pilotAt(8, 2, 6));
  assert.deepEqual(strong, {
    type: "armyReported",
    faction: "amber",
    rival: "violet",
    city: fromOffset(1, 2),
    heading: headingOf(fromOffset(1, 2), fromOffset(8, 2)),
    days: 1,
    strength: "stronger",
  });
  const weak = report(pilotAt(10, 2));
  assert.ok(weak?.type === "armyReported");
  assert.deepEqual([weak.days, weak.strength], [2, "weaker"]);
});

test("nobody reports whom one sees anyway, or a partner", () => {
  const near = pilotAt(4, 4);
  assert.ok(inSight(mini, worldOf(near), "amber").has(hexKey(fromOffset(4, 4))));
  assert.equal(report(near), undefined);
  const far = pilotAt(8, 2);
  const treaty = { between: ["amber", "violet"], kind: "peace", since: 1, until: null } as const;
  assert.equal(report({ ...far, world: { ...worldOf(far), treaties: [treaty] } }), undefined);
});

test("the report comes in the morning, and only to whoever it is for", () => {
  const theirs = act(open(), { type: "endDay" }).state;
  const { state, events } = act(theirs, { type: "endDay" });
  const heard = (faction: string) =>
    eventsFor(mini, state, events, faction).some(({ type }) => type === "armyReported");
  assert.deepEqual([heard("amber"), heard("violet")], [true, false]);
});

test("what happens out of sight turns up as a rumour, without its place", () => {
  const hex = fromOffset(10, 5);
  const routed: WorldEvent = { type: "heroRouted", faction: "violet", hero: PILOT, unit: "pilot", days: 5 };
  const taken: WorldEvent = { type: "cityTaken", faction: "violet", from: "rust", hex };
  assert.deepEqual(eventsFor(mini, open(), [taken, routed], "amber"), [
    { type: "rumour", faction: "violet", of: "cityTaken", from: "rust" },
    { type: "rumour", faction: "violet", of: "heroRouted" },
  ]);
  const settled = { type: "battleSettled", hero: null, won: true, lost: [], reward: {} } as const;
  const fought: WorldEvent[] = [{ ...settled, faction: "amber" }, routed];
  assert.deepEqual(eventsFor(mini, open(), fought, "amber"), [{ ...settled, faction: "amber" }]);
});
