// Gusts (GAME_DESIGN §6). East is 0 and west is 3, so that the rows of the hangar of `mini` tell where somebody ends.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawBoard } from "../../../src/core/battle/board.ts";
import { type BattleState, findSquad, type Squad } from "../../../src/core/battle/state.ts";
import { blow, gustAt, gustHarm, gustPerils } from "../../../src/core/battle/wind.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { BoardDef, WindDef } from "../../../src/story/types.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const key = (column: number, row: number) => hexKey(fromOffset(column, row));
const wind: WindDef = { every: 2, force: 2, blows: [0, 3] };

/** All deck besides `ground`, and the second round is just over. */
function windy(
  squads: Readonly<Record<string, readonly [number, number]>>,
  {
    ground = {},
    obstacles = {},
    change = {},
    round = 3,
  }: {
    readonly ground?: Readonly<Record<string, string>>;
    readonly obstacles?: Readonly<Record<string, string>>;
    readonly change?: Readonly<Record<string, Partial<Squad>>>;
    readonly round?: number;
  } = {},
): BattleState {
  const of = (letter: string) =>
    Object.entries(squads)
      .filter(([id]) => id.startsWith(letter))
      .map(([, place]) => at("welder", ...place));
  const { battle } = battleOf(of("a"), of("d"), change);
  assert.ok(battle);
  const board = Object.fromEntries(
    Object.entries(battle.board).map(([on, field]) => [
      on,
      { ...field, terrain: ground[on] ?? "deck", height: 0 },
    ]),
  );
  return { ...battle, board, obstacles, wind, round };
}
const placeOf = (battle: BattleState, id: string) => findSquad(battle, id)?.hex;

test("a gust comes after every so many rounds, one way after the other", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((round) => gustAt({ wind }, round)),
    [null, 0, null, 3, null, 0],
  );
  assert.equal(gustAt({ wind: null }, 2), null);
});

test("it moves both sides, and those in a row together", () => {
  const { battle, events } = blow(rules, windy({ a1: [0, 0], a2: [1, 0], d1: [0, 4] }));
  assert.deepEqual(placeOf(battle, "a1"), fromOffset(2, 0));
  assert.deepEqual(placeOf(battle, "a2"), fromOffset(3, 0));
  assert.deepEqual(placeOf(battle, "d1"), fromOffset(2, 4));
  assert.deepEqual(
    events.map(({ type }) => type),
    ["windBlew", "squadCarried", "squadCarried", "squadCarried"],
  );
  // At the edge it ends
  const west = blow(rules, windy({ a1: [1, 0], d1: [4, 4] }, { round: 5 })).battle;
  assert.deepEqual(placeOf(west, "a1"), fromOffset(0, 0));
  assert.deepEqual(placeOf(west, "d1"), fromOffset(2, 4));
});

test("whoever defends or stands behind something stays", () => {
  const start = windy(
    { a1: [0, 0], d1: [2, 4] },
    { change: { a1: { defending: true } }, obstacles: { [key(1, 4)]: "slab" } },
  );
  const { battle, events } = blow(rules, start);
  assert.deepEqual(battle.squads, start.squads);
  assert.deepEqual(events, [{ type: "windBlew", to: 0 }]);
});

test("it blows into chasms and against stakes, and that can be seen beforehand", () => {
  const start = windy(
    { a1: [0, 0], d1: [0, 4], d2: [0, 2] },
    { ground: { [key(2, 0)]: "shaft" }, obstacles: { [key(2, 4)]: "stakes" } },
  );
  const { battle } = blow(rules, start);
  assert.equal(findSquad(battle, "a1")?.health, 0);
  assert.equal(findSquad(battle, "d1")?.health, (findSquad(start, "d1")?.health ?? 0) - 5);
  assert.equal(gustHarm(rules, start, fromOffset(0, 0), 0), Number.POSITIVE_INFINITY);
  assert.equal(gustHarm(rules, start, fromOffset(0, 4), 0), 5);
  assert.equal(gustHarm(rules, start, fromOffset(0, 2), 0), 0);
  assert.deepEqual(
    gustPerils(rules, start, 2).map(hexKey).sort(),
    [key(0, 0), key(1, 0), key(0, 4), key(1, 4)].sort(),
  );
  assert.deepEqual(gustPerils(rules, start, 3), []);
});

test("in a battle it comes when the round ends, and can decide it", () => {
  const state = battleOf([at("welder", 0, 0)], [at("welder", 3, 0)]);
  const start = windy({ a1: [0, 0], d1: [3, 0] }, { ground: { [key(4, 0)]: "shaft" }, round: 2 });
  // Whoever has acted without moving defends: so the one at the edge has to move first
  const { battle } = play(
    {
      ...state,
      battle: { ...start, squads: start.squads.map((one) => ({ ...one, acted: one.id === "d1" })) },
    },
    { type: "endTurn", squad: "a1" },
  );
  assert.equal(battle.winner, "attacker");
  assert.equal(battle.round, 3);
});

test("a place brings its wind along, and either way can be the first", () => {
  const def: BoardDef = { id: "field", columns: 12, rows: 8, ground: "deck", features: [], wind };
  const first = new Set(Array.from({ length: 12 }, (_, seed) => drawBoard(rules, def, seed).wind?.blows[0]));
  assert.deepEqual([...first].sort(), [0, 3]);
});
