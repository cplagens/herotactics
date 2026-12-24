// Obstacles and chasms (GAME_DESIGN §6). Those of `mini`: drum rolls 3 hexes and goes off with attack 8, radius 1; slab
// gives 50 % shelter; locker breaks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDistances } from "../../../src/ai/battle/distances.ts";
import { legalCommands } from "../../../src/core/apply.ts";
import { damageOf } from "../../../src/core/battle/attack.ts";
import { foresee } from "../../../src/core/battle/foresee.ts";
import { type BattleState, findSquad, type Squad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import { readMap } from "../../../src/core/map.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, type Ground, play, refusal, rules } from "../../fixtures/battle.ts";

const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const kick = (column: number, row: number): Command => ({
  type: "hitObstacle",
  squad: "a1",
  target: fromOffset(column, row),
});

/** Five by five hexes of flat deck. */
const deck: Ground = {
  rules,
  board: readMap({
    id: "deck",
    legend: { d: "deck" },
    rows: Array.from({ length: 5 }, () => "d0 d0 d0 d0 d0"),
  }),
  attacker: "amber",
  defender: "violet",
};
const onDeck = (
  attackers: Parameters<typeof battleOf>[0],
  defenders: Parameters<typeof battleOf>[1],
  change: Parameters<typeof battleOf>[2] = {},
) => battleOf(attackers, defenders, change, deck);

/** `things`: name of an obstacle, or "shaft" for the terrain, with column and row. */
type Thing = readonly [string, number, number];
function withThings(start: GameState, ...things: readonly Thing[]): GameState {
  const { battle } = start;
  assert.ok(battle);
  const board = { ...battle.board };
  const obstacles: Record<string, string> = {};
  for (const [name, column, row] of things) {
    const place = key(column, row);
    const field = board[place];
    assert.ok(field);
    if (name === "shaft") board[place] = { ...field, terrain: "shaft" };
    else obstacles[place] = name;
  }
  return { ...start, battle: { ...battle, board, obstacles } };
}
const healthOf = (battle: BattleState, id: string) => findSquad(battle, id)?.health;

test("nobody enters the hex of an obstacle, and the way around it is longer", () => {
  const start = onDeck([at("slinger", 0, 2)], [at("welder", 4, 2)]);
  const blocked = withThings(start, ["slab", 1, 2]);
  const goals = (state: GameState) =>
    legalCommands(rules, state, "amber").flatMap((one) => (one.type === "moveSquad" ? [hexKey(one.to)] : []));
  assert.ok(goals(start).includes(key(1, 2)));
  assert.ok(goals(start).includes(key(2, 2)));
  assert.ok(!goals(blocked).includes(key(1, 2)));
  assert.ok(!goals(blocked).includes(key(2, 2)));

  const wayOf = ({ battle }: GameState) => {
    assert.ok(battle);
    return createDistances(rules, battle.board).wayOf(battle, "a1");
  };
  const open = onDeck([at("welder", 0, 0)], [at("welder", 4, 0)]);
  // The only way leads through the second row
  assert.equal(wayOf(open), 3);
  assert.equal(wayOf(withThings(open, ["slab", 2, 0])), 4);
});

test("a wall right in front of the target weakens shots, one further away does not", () => {
  const damage = (...things: readonly Thing[]) => {
    const { battle } = withThings(onDeck([at("slinger", 0, 2)], [at("welder", 3, 2)]), ...things);
    assert.ok(battle);
    const [squad, target] = battle.squads as readonly [Squad, Squad];
    return damageOf(rules, battle, squad, target);
  };
  assert.equal(damage(), 4);
  assert.equal(damage(["slab", 2, 2]), 2);
  assert.equal(damage(["slab", 1, 2]), 4);
  assert.equal(damage(["locker", 2, 2]), 4);
});

test("a kicked drum rolls away from the squad until its way is over", () => {
  const start = withThings(onDeck([at("welder", 0, 0)], [at("welder", 4, 4)]), ["drum", 1, 0]);
  const { battle, events } = play(start, kick(1, 0));
  assert.deepEqual(battle.obstacles, { [key(4, 0)]: "drum" });
  const [first] = events;
  assert.ok(first?.type === "obstacleRolled" && !first.lost);
  assert.equal(first.path.length, 4);
  assert.notEqual(battle.active, "a1");
});

test("against a squad it goes off, and hits its neighbours too", () => {
  const start = withThings(onDeck([at("winch", 0, 2)], [at("welder", 4, 2), at("winch", 3, 1)]), [
    "drum",
    1,
    2,
  ]);
  const { battle, events } = play(start, kick(1, 2));
  assert.deepEqual(battle.obstacles, {});
  // 8 against armour 3 and 2
  assert.equal(healthOf(battle, "d1"), 15);
  assert.equal(healthOf(battle, "d2"), 16 - 6);
  assert.equal(healthOf(battle, "a1"), 16);
  assert.deepEqual(
    events.slice(0, 4).map(({ type }) => type),
    ["obstacleRolled", "obstacleBurst", "squadHit", "squadHit"],
  );
});

test("not without room in front of it, and only by whoever stands next to it", () => {
  const start = onDeck([at("welder", 0, 2)], [at("welder", 2, 2)]);
  assert.equal(refusal(withThings(start, ["drum", 1, 2]), kick(1, 2)), "tooClose");
  assert.equal(refusal(withThings(start, ["drum", 0, 1]), kick(0, 1)), null);
  // A shaft would swallow it, a bulkhead stops it, and so does the edge of the board
  const corner = onDeck([at("welder", 1, 0)], [at("welder", 4, 4)]);
  assert.equal(refusal(withThings(corner, ["drum", 0, 0]), kick(0, 0)), "noRoom");
  assert.equal(refusal(withThings(start, ["drum", 3, 2]), kick(3, 2)), "outOfRange");
  assert.equal(refusal(withThings(start, ["slab", 1, 2]), kick(1, 2)), "noEffect");
  assert.equal(refusal(start, kick(1, 2)), "noTarget");
});

test("a shooter sets it off from afar, but not at its own feet", () => {
  const start = withThings(onDeck([at("slinger", 0, 2)], [at("welder", 3, 1)]), ["drum", 3, 2]);
  const { battle, events } = play(start, kick(3, 2));
  assert.ok(events[0]?.type === "obstacleBurst" && events[0].shot);
  assert.equal(healthOf(battle, "d1"), 15);
});

test("a chain: each squad is hit once, boxes break, plates stay", () => {
  const start = withThings(
    onDeck([at("slinger", 0, 2)], [at("welder", 3, 1), at("welder", 4, 4)]),
    ["drum", 2, 2],
    ["drum", 3, 2],
    ["locker", 4, 2],
    ["slab", 2, 1],
  );
  const { battle, events } = play(start, kick(2, 2));
  assert.deepEqual(battle.obstacles, { [key(2, 1)]: "slab" });
  assert.equal(events.filter(({ type }) => type === "obstacleBurst").length, 2);
  assert.equal(events.filter(({ type }) => type === "squadHit").length, 1);
  assert.equal(healthOf(battle, "d1"), 15);
  const foreseen = foresee(rules, start, { type: "hitObstacle", squad: "a1", target: fromOffset(2, 2) });
  assert.ok(foreseen.ok);
  assert.equal(foreseen.events.filter(({ event }) => event.type === "obstacleBurst").length, 2);
});

test("a blast sets off what lies in its area", () => {
  const start = withThings(onDeck([at("launcher", 0, 2)], [at("welder", 3, 2), at("winch", 4, 3)]), [
    "drum",
    3,
    3,
  ]);
  const { battle } = play(start, {
    type: "useAbility",
    squad: "a1",
    ability: 0,
    target: fromOffset(3, 2),
  });
  assert.deepEqual(battle.obstacles, {});
  assert.equal(healthOf(battle, "d2"), 16 - 6);
});

test("shoved into a chasm a squad is lost, whatever it has left", () => {
  const start = withThings(
    onDeck([at("winch", 0, 2)], [at("welder", 1, 2), at("welder", 4, 4)], { d1: { shield: 9 } }),
    ["shaft", 2, 2],
  );
  const push: Command = { type: "useAbility", squad: "a1", ability: 1, target: fromOffset(1, 2) };
  const { battle, events } = play(start, push);
  assert.equal(healthOf(battle, "d1"), 0);
  assert.deepEqual(
    events.slice(0, 3).map(({ type }) => type),
    ["squadShoved", "squadFell", "squadRouted"],
  );
  assert.ok(events[1]?.type === "squadFell" && events[1].deep);
});

test("an obstacle stops a shove, and a drum can fall into a chasm", () => {
  const push: Command = { type: "useAbility", squad: "a1", ability: 1, target: fromOffset(1, 2) };
  const shoved = onDeck([at("winch", 0, 2)], [at("welder", 1, 2)]);
  assert.equal(refusal(withThings(shoved, ["slab", 2, 2]), push), "noEffect");

  const start = withThings(
    onDeck([at("welder", 0, 2)], [at("welder", 4, 4)]),
    ["drum", 1, 2],
    ["shaft", 3, 2],
  );
  const { battle, events } = play(start, kick(1, 2));
  assert.deepEqual(battle.obstacles, {});
  assert.ok(events[0]?.type === "obstacleRolled" && events[0].lost);
});

test("a chain that takes the last ones of both sides is the victory of whoever set it off", () => {
  const weak = { health: 1 };
  const start = withThings(
    onDeck([at("slinger", 0, 2)], [at("welder", 4, 2)], { a1: weak, d1: weak }),
    ["drum", 1, 2],
    ["drum", 2, 2],
    ["drum", 3, 2],
  );
  const { battle } = play(start, kick(3, 2));
  assert.equal(healthOf(battle, "a1"), 0);
  assert.equal(healthOf(battle, "d1"), 0);
  assert.equal(battle.winner, "attacker");
});
