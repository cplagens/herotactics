// The AI on the yard of `mini`: it only gets views, as in the game.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hurtsTomorrow } from "../../src/ai/strategy/danger.ts";
import { goalsFor } from "../../src/ai/strategy/goals.ts";
import { armyOf, mightOf, oddsOf } from "../../src/ai/strategy/might.ts";
import { planWorld } from "../../src/ai/strategy/play.ts";
import { fromOffset, sameHex } from "../../src/core/hex.ts";
import type { Rules } from "../../src/core/rules.ts";
import type { GameState } from "../../src/core/state.ts";
import { viewFor } from "../../src/core/visibility.ts";
import type { ModuleDef } from "../../src/story/types.ts";
import mini from "../fixtures/stories/mini/story.ts";
import { act, heroOf, withHero, worldOf, yard } from "../fixtures/world.ts";

const plan = (state: GameState, rules: Rules = mini) =>
  planWorld(rules, viewFor(rules, state, worldOf(state).turn));
/** Everything it does until the day is over or a battle begins. */
function dayOf(start: GameState): { state: GameState; reasons: string[] } {
  let state = start;
  const reasons: string[] = [];
  for (let count = 0; count < 50; count++) {
    const { command, reason } = plan(state);
    reasons.push(reason);
    state = act(state, command).state;
    if (command.type === "endDay" || state.battle) return { state, reasons };
  }
  return assert.fail("The day does not end");
}
const armed = (health: number) =>
  withHero(yard(), {
    squads: Array.from({ length: 6 }, (_, index) => ({
      id: `x${index}`,
      unit: "welder",
      health,
      experience: 0,
    })),
  });

test("might grows with squads and health, wounded ones count less", () => {
  const might = (size: number, health = 20) => mightOf(mini, Array(size).fill({ unit: "welder", health }));
  assert.equal(might(2), might(1) * 4);
  assert.equal(oddsOf(might(2, 10), might(2)), 50);
});

test("hires, builds, and goes out to take places", () => {
  const { state, reasons } = dayOf(yard());
  assert.ok(reasons.includes("hire") && reasons.includes("build"));
  let now = state;
  for (let day = 0; day < 4 && !now.battle; day++) now = dayOf(now).state;
  assert.ok(now.battle || worldOf(now).outposts.some(({ owner }) => owner === "amber"));
});

test("attacks guards only with an army that can win", () => {
  const guard = fromOffset(0, 5);
  const wants = (state: GameState) =>
    goalsFor(mini, worldOf(viewFor(mini, state, "amber")), heroOf(state)).some(({ hex }) =>
      sameHex(hex, guard),
    );
  assert.equal(wants(armed(20)), true);
  const weak = withHero(armed(1), { health: 1 });
  assert.equal(wants(weak), false);
  const [foe] = worldOf(weak).guards;
  assert.ok(foe && oddsOf(mightOf(mini, armyOf(heroOf(weak))), mightOf(mini, foe.squads)) < 100);
});

test("goes home to rest when hurt", () => {
  const hurt = withHero(armed(3), { hex: fromOffset(1, 4), health: 3 });
  assert.equal(goalsFor(mini, worldOf(hurt), heroOf(hurt))[0]?.reason, "rest and hire at home");
});

test("does not sleep where the ground will change", () => {
  const cycle = { module: "terrainCycle", first: 2, every: 10, days: 2, height: 0, to: { deck: "rubble" } };
  const rules: Rules = { ...mini, modules: [{ ...cycle, harm: 20 } as ModuleDef] };
  // Only the step at 5, 2 and 6, 2 is high enough
  const army = armed(20);
  const empty = { purses: {}, outposts: [], finds: [], guards: [], remembered: {} };
  const bare = { ...army, world: { ...worldOf(army), ...empty } };
  const start = withHero(bare, { hex: fromOffset(5, 3), moves: 4 });
  const bad = (state: GameState) => hurtsTomorrow(rules, worldOf(state), heroOf(state), heroOf(state).hex);
  assert.equal(bad(start), true);
  let state = start;
  for (let next = plan(state, rules); next.command.type !== "endDay"; next = plan(state, rules)) {
    state = act(state, next.command).state;
  }
  assert.equal(bad(state), false);
});
