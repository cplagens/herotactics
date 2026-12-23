import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rules } from "../../../src/core/rules.ts";
import type { GameState } from "../../../src/core/state.ts";
import { DEFENDERS } from "../../../src/core/world/city.ts";
import { garrisonOf, reinforcementsOf } from "../../../src/core/world/garrison.ts";
import { armyOf, mightOf, oddsOf } from "../../../src/core/world/might.ts";
import type { Guard } from "../../../src/core/world/state.ts";
import mini from "../../fixtures/stories/mini/story.ts";
import { act, go, heroOf, hexes, withHero, worldOf, yard } from "../../fixtures/world.ts";

const [PLACE] = hexes([0, 5]);
const squadsOf = (size: number) =>
  Array.from({ length: size }, (_, index) => ({
    id: `y${index}`,
    unit: "welder",
    health: 20,
    experience: 0,
  }));

/** The guards on 0, 5 keep up. */
function keepingUp(match: number, start = yard()): GameState {
  const guards = worldOf(start).guards.map((guard) => ({ ...guard, match }));
  return withHero({ ...start, world: { ...worldOf(start), guards } }, {});
}
const guardOf = (state: GameState): Guard => {
  const [guard] = worldOf(state).guards;
  assert.ok(guard);
  return guard;
};

test("a garrison reaches its share of the might of whoever comes, and no more than it needs", () => {
  const state = withHero(keepingUp(90), { squads: squadsOf(5) });
  const [guard, hero] = [guardOf(state), heroOf(state)];
  const army = garrisonOf(mini, guard, hero);
  assert.ok(army.length > guard.squads.length);
  const share = (squads: typeof army) => oddsOf(mightOf(mini, squads), mightOf(mini, armyOf(hero)));
  assert.ok(share(army) >= 89);
  assert.ok(share(army.slice(0, -1)) < 90);
});

test("guards without it stay as they are, and no garrison is bigger than a battlefield", () => {
  const strong = withHero(keepingUp(0), { squads: squadsOf(6) });
  assert.deepEqual(reinforcementsOf(mini, guardOf(strong), heroOf(strong)), []);
  const crowd = withHero(keepingUp(1000), { squads: squadsOf(6) });
  assert.equal(garrisonOf(mini, guardOf(crowd), heroOf(crowd)).length, DEFENDERS);
});

test("those who join fight, and are gone afterwards unless nobody else is left", () => {
  const start = withHero(keepingUp(90), { squads: squadsOf(5) });
  const { squads: own } = guardOf(start);
  const { state } = act(start, go(start, 0, 5));
  const { battle } = state;
  assert.ok(battle);
  const defenders = battle.squads.filter(({ side }) => side === "defender");
  assert.equal(defenders.length, garrisonOf(mini, guardOf(start), heroOf(start)).length);
  const lostWith = (alive: (id: string) => boolean) => {
    const squads = battle.squads.map((squad) => ({ ...squad, health: alive(squad.id) ? 5 : 0 }));
    const over = { ...state, battle: { ...battle, winner: "defender" as const, squads } };
    return guardOf(act(over, { type: "closeBattle" }).state).squads;
  };
  const isOwn = (id: string) => own.some((squad) => squad.id === id);
  assert.deepEqual(
    lostWith(() => true).map(({ id }) => id),
    own.map(({ id }) => id),
  );
  const joined = lostWith((id) => !isOwn(id));
  assert.equal(joined.length, defenders.length - own.length);
});

test("a free city belongs to whoever beats its guards, and is not left without defence", () => {
  const world = { ...mini.worlds[0], cities: [{ faction: "strays", column: 0, row: 5, slots: 2 }] };
  const rules = { ...mini, worlds: [world] } as Rules;
  const start = yard({ amber: "human", violet: "human" }, rules);
  const guarded = worldOf(start).cities.filter(({ faction }) => faction === "strays");
  assert.deepEqual(
    guarded.map(({ hex }) => hex),
    [PLACE],
  );
  const { state } = act(start, go(start, 0, 5));
  assert.ok(state.battle);
  const won = { ...state, battle: { ...state.battle, winner: "attacker" as const } };
  const after = act(won, { type: "closeBattle" });
  assert.ok(after.events.some((event) => event.type === "cityTaken" && event.from === "strays"));
  assert.equal(worldOf(after.state).cities.filter(({ faction }) => faction === "amber").length, 2);
  assert.deepEqual(Object.keys(worldOf(after.state).explored).sort(), ["amber", "violet"]);
});
