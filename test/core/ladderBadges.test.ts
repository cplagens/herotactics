// Badges of a ladder (GAME_DESIGN §6): what a battle has to have in it.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BattleState, Side } from "../../src/core/battle/state.ts";
import type { BattleEvent } from "../../src/core/commands.ts";
import { afterBattle, findLadder, type LadderState, startLadder } from "../../src/core/ladder.ts";
import { type Achieved, achievedIn, fulfils, newBadges, readBadges } from "../../src/core/ladderBadges.ts";
import { tally } from "../../src/core/ladderDeeds.ts";
import type { BadgeDef, LadderDef } from "../../src/story/types.ts";
import { at, battleOf } from "../fixtures/battle.ts";
import mini from "../fixtures/stories/mini/story.ts";

const def = findLadder(mini, "roster") as LadderDef;
const before: LadderState = {
  ...startLadder(def, { faction: "amber", difficulty: "normal", seed: 1 }),
  won: 2,
};
const start: BattleState =
  battleOf(
    [at("welder", 0, 0), at("welder", 0, 2)],
    [at("welder", 4, 0), at("welder", 4, 2), at("welder", 4, 4)],
  ).battle ?? assert.fail();

/** A battle with these events, in which `down` are routed at the end. */
function played(
  events: readonly BattleEvent[],
  { winner = "attacker", down = [] }: { winner?: Side; down?: readonly string[] } = {},
  steps = 3,
): Achieved {
  const squads = start.squads.map((squad) => (down.includes(squad.id) ? { ...squad, health: 0 } : squad));
  const end: BattleState = { ...start, squads, winner, round: 4 };
  const feats = tally(start, events, def);
  const { report } = afterBattle(mini, def, before, end, feats);
  return achievedIn(start, end, events, feats, { report, before, steps });
}

const hex = { q: 0, r: 0 };
const turn = (squad: string): BattleEvent => ({ type: "turnStarted", squad });
const loss = { damage: 9, absorbed: 0, health: 0 };
const hit = (squad: string, target: string): BattleEvent => ({
  ...{ type: "squadHit", squad, target, counter: false },
  ...loss,
});
const fell = (squad: string): BattleEvent => ({ type: "squadFell", squad, deep: true, ...loss });
const harmed = (squad: string): BattleEvent => ({ type: "squadHarmed", squad, terrain: "wires", ...loss });
const routed = (squad: string): BattleEvent => ({ type: "squadRouted", squad });
const burst = (squad: string): BattleEvent => ({
  ...{ type: "obstacleBurst", squad, obstacle: "drum", hex, hexes: [hex], shot: true },
});
const pulled = (squad: string): BattleEvent => ({
  ...{ type: "leverPulled", squad, obstacle: "switch", hex, changed: [] },
});

test("chasms count for enemies in a turn of the player only", () => {
  const events = [turn("a1"), fell("d1"), fell("a2"), turn("d2"), fell("d3")];
  assert.equal(played(events).chasm, 1);
});

test("blasts count the most enemies in one turn, each once, and not a blow before", () => {
  const events = [
    ...[turn("a1"), hit("a1", "d3"), burst("a1"), hit("a1", "d1"), hit("a1", "d1"), hit("a1", "a2")],
    ...[turn("a2"), burst("a2"), hit("a2", "d1"), hit("a2", "d2")],
    ...[turn("d1"), burst("d1"), hit("d1", "d1"), hit("d1", "d2"), hit("d1", "d3")],
  ];
  assert.equal(played(events).blast, 2);
});

test("a lever counts whom it hurts at once, the ground whom it routs", () => {
  const events = [
    ...[turn("a1"), pulled("a1"), harmed("d1"), routed("d1"), harmed("d2"), harmed("a2")],
    ...[turn("d3"), harmed("d3"), routed("d3")],
    ...[turn("a2"), hit("a2", "d2"), routed("d2")],
  ];
  const { lever, ground, routed: most } = played(events);
  assert.deepEqual([lever, ground, most], [2, 2, 1]);
});

const goal = (of: BadgeDef["goal"]): BadgeDef => ({ id: "one", goal: of });

test("goals of a victory need the victory", () => {
  const won = played([]);
  const lost = played([], { winner: "defender" });
  const hurt = played([], { down: ["a1"] });
  for (const [badge, done] of [
    [goal({ of: "unhurt", foes: 3 }), true],
    [goal({ of: "unhurt", foes: 4 }), false],
    [goal({ of: "fast", rounds: 4, foes: 3 }), true],
    [goal({ of: "fast", rounds: 3, foes: 3 }), false],
    [goal({ of: "outnumbered", by: 1 }), true],
    [goal({ of: "outnumbered", by: 2 }), false],
    [goal({ of: "finish", division: 0 }), true],
    [goal({ of: "finish", division: 1 }), false],
    [goal({ of: "circle" }), false],
  ] as const) {
    assert.equal(fulfils(badge, won), done, JSON.stringify(badge));
    assert.equal(fulfils(badge, lost), false);
  }
  assert.equal(fulfils(goal({ of: "unhurt", foes: 1 }), hurt), false);
  // Not yet the last battle
  assert.equal(played([], {}, 5).finished, null);
});

test("each badge comes once, and storage is not trusted", () => {
  const badges = [
    { id: "deep", goal: { of: "chasm", count: 1 } },
    { id: "deeper", goal: { of: "chasm", count: 2 } },
  ] as const;
  const with2: LadderDef = { ...def, badges };
  const done = played([turn("a1"), fell("d1")]);
  assert.deepEqual(newBadges(with2, {}, done), [badges[0]]);
  assert.deepEqual(newBadges(with2, { deep: 20_000 }, done), []);
  assert.deepEqual(newBadges(def, {}, done), []);
  assert.deepEqual(readBadges(with2, { deep: 5, deeper: "yes", other: 3 }), { deep: 5 });
  assert.deepEqual(readBadges(with2, "[]"), {});
});
