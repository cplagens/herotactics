// The AI on the yard of `mini`: it only gets views, as in the game.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hurtsTomorrow } from "../../src/ai/strategy/danger.ts";
import { goalsFor } from "../../src/ai/strategy/goals.ts";
import { planWorld } from "../../src/ai/strategy/play.ts";
import { daring, STRATEGIES } from "../../src/ai/strategy/skill.ts";
import { activeFaction, apply } from "../../src/core/apply.ts";
import { fromOffset, sameHex } from "../../src/core/hex.ts";
import type { Rules } from "../../src/core/rules.ts";
import type { GameState } from "../../src/core/state.ts";
import { viewFor } from "../../src/core/visibility.ts";
import { armyOf, mightOf, oddsOf } from "../../src/core/world/might.ts";
import { discover } from "../../src/core/world/sight.ts";
import { worldFields } from "../../src/core/world/state.ts";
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
    goalsFor(mini, worldOf(viewFor(mini, state, "amber")), heroOf(state), STRATEGIES.normal).some(({ hex }) =>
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
  assert.equal(
    goalsFor(mini, worldOf(hurt), heroOf(hurt), STRATEGIES.normal)[0]?.reason,
    "rest and hire at home",
  );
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

const PILOT = "s4";
const rivals = (difficulty: GameState["difficulty"]["world"] = "hard"): GameState => {
  const start = yard({ amber: "ai", violet: "ai" });
  return { ...start, difficulty: { ...start.difficulty, world: difficulty } };
};
const squadsOf = (size: number, health = 20) =>
  Array.from({ length: size }, (_, index) => ({ id: `y${index}`, unit: "welder", health, experience: 0 }));
const reasonsFor = (state: GameState): string[] =>
  goalsFor(
    mini,
    worldOf(viewFor(mini, state, "amber")),
    heroOf(state),
    STRATEGIES[state.difficulty.world],
  ).map(({ reason }) => reason);

test("goes for the city of a rival when strong enough, and dares more as the days go by", () => {
  const strong = withHero(rivals(), { hex: fromOffset(8, 3), squads: squadsOf(6) });
  assert.equal(reasonsFor(strong)[0], "take a city");
  const weak = withHero(strong, { squads: squadsOf(1, 8) });
  assert.ok(!reasonsFor(weak).includes("take a city"));
  const { hardest, hard, normal, easy } = STRATEGIES;
  const needed = [easy, normal, hard, hardest].map((level) => daring(level, 5));
  assert.deepEqual(
    needed,
    [...new Set(needed)].sort((a, b) => b - a),
  );
  assert.ok(daring(hard, 50) < daring(hard, 5));
});

test("beats weaker rivals and gets away from stronger ones", () => {
  const met = withHero(rivals(), { hex: fromOffset(5, 4), squads: squadsOf(6) });
  const beside = withHero(met, { hex: fromOffset(7, 5), squads: [] }, PILOT);
  assert.ok(reasonsFor(beside).includes("beat a rival"));
  const hunted = withHero(withHero(beside, { squads: [] }), { squads: squadsOf(6) }, PILOT);
  assert.ok(!reasonsFor(hunted).includes("beat a rival"));
  assert.ok(reasonsFor(hunted).includes("get away from somebody stronger"));
});

test("goes home when a rival comes near who is too strong for the citizens", () => {
  const away = withHero(rivals(), { hex: fromOffset(4, 4), squads: squadsOf(5) });
  const threat = withHero(away, { hex: fromOffset(5, 3), squads: squadsOf(6) }, PILOT);
  assert.ok(reasonsFor(threat).includes("defend a city"));
  assert.ok(!reasonsFor(away).includes("defend a city"));
});

test("answers an offer by the attitude that people can read, and asks for a truce when afraid", () => {
  const start = yard({ amber: "human", violet: "ai" });
  const turn = act(act(start, { type: "offerTreaty", to: "violet", kind: "truce" }).state, {
    type: "endDay",
  });
  const ask = (state: GameState) => {
    const { command } = planWorld(mini, viewFor(mini, state, "violet"));
    return command.type === "answerOffer" ? command.accept : command.type;
  };
  assert.equal(ask(turn.state), false);
  const host = { squads: squadsOf(6), hex: fromOffset(9, 4) };
  assert.equal(ask(withHero(turn.state, host)), true);
  const quiet = act(start, { type: "endDay" }).state;
  const seen = withHero({ ...quiet, world: { ...worldOf(quiet), day: 4 } }, host);
  assert.equal(ask(seen), "offerTreaty");
});

test("gives up only when both land and the army in sight say so, and accepts whoever gives up", () => {
  const start = act(yard({ amber: "human", violet: "ai" }), { type: "endDay" }).state;
  const beaten = (day: number, cities: number, squads: number) => {
    const world = worldOf(start);
    const [home, ...others] = world.cities;
    assert.ok(home);
    const more = Array.from({ length: cities }, (_, index) => ({ ...home, hex: fromOffset(5 + index, 0) }));
    const grown = { ...world, day, cities: [home, ...others, ...more] };
    const late = { ...start, world: discover(grown, "violet", new Set(worldFields(mini, world).keys())) };
    const state = withHero(late, { squads: squadsOf(squads), hex: fromOffset(9, 4) });
    const { command } = planWorld(mini, viewFor(mini, state, "violet"));
    return command.type === "offerTreaty" && command.kind === "surrender";
  };
  assert.equal(beaten(20, 1, 6), true);
  assert.equal(beaten(16, 1, 6), false);
  assert.equal(beaten(20, 0, 6), false);
  assert.equal(beaten(20, 1, 0), false);
  const turn = act(yard({ amber: "human", violet: "ai" }), {
    ...{ type: "offerTreaty", to: "violet", kind: "surrender" },
  } as const).state;
  const { command } = planWorld(mini, viewFor(mini, act(turn, { type: "endDay" }).state, "violet"));
  assert.deepEqual(command, { type: "answerOffer", from: "amber", accept: true });
});

test("beats a weak rival before the gates instead of going home to defend", () => {
  const start = rivals();
  const strong = withHero(start, { squads: squadsOf(6), hex: fromOffset(1, 4), moves: 6 });
  const weak = withHero(strong, { squads: [], health: 5, hex: fromOffset(2, 4) }, PILOT);
  const bare = { ...weak, world: { ...worldOf(weak), outposts: [], finds: [], guards: [], purses: {} } };
  assert.equal(reasonsFor(bare)[0], "beat a rival");
});

test("whoever ends the turn of a person begins no battle and leaves treaties alone", () => {
  const start = withHero(rivals(), { squads: squadsOf(6), hex: fromOffset(1, 4), moves: 6 });
  const weak = withHero(start, { squads: [], health: 5, hex: fromOffset(2, 4) }, PILOT);
  const turn = activeFaction(weak) ?? "";
  const turnOf = (standIn: boolean): { state: GameState; types: string[] } => {
    let state = weak;
    const types: string[] = [];
    while (!state.battle && activeFaction(state) === turn && types.length < 60) {
      const { command } = planWorld(mini, viewFor(mini, state, turn), standIn);
      const result = apply(mini, state, command);
      assert.ok(result.ok);
      state = result.state;
      types.push(command.type);
    }
    return { state, types };
  };
  // For itself it attacks
  assert.notEqual(turnOf(false).state.battle, null);
  const { state, types } = turnOf(true);
  assert.equal(state.battle, null);
  assert.equal(types.at(-1), "endDay");
  for (const type of ["offerTreaty", "answerOffer", "breakTreaty", "dismiss"])
    assert.ok(!types.includes(type));
});
