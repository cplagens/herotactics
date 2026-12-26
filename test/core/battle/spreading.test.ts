// Ground that spreads (GAME_DESIGN §6). Of `mini`: weed costs 2 health, grows onto deck after every second round, and burns down to
// rubble with 3 harm for one more round.
import assert from "node:assert/strict";
import { test } from "node:test";
import { growingAt, growsHere } from "../../../src/core/battle/spreading.ts";
import { type BattleState, findSquad } from "../../../src/core/battle/state.ts";
import type { BattleEvent, Command } from "../../../src/core/commands.ts";
import { fromOffset, type HexKey, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { afterEvent } from "../../../src/view/after.ts";
import { at, battleOf, play, rules } from "../../fixtures/battle.ts";

const key = (column: number, row: number) => hexKey(fromOffset(column, row));

/** Everything is rubble besides these hexes. */
function garden(
  start: GameState,
  ground: Readonly<Record<string, string>>,
  change: Partial<BattleState> = {},
): GameState {
  const { battle } = start;
  assert.ok(battle);
  const board = Object.fromEntries(
    Object.entries(battle.board).map(([at, field]) => [
      at,
      { ...field, height: 0, terrain: ground[at] ?? "rubble" },
    ]),
  );
  return { ...start, battle: { ...battle, board, ...change } };
}
/** Everybody ends the turn until a round is over. */
function round(state: GameState): { state: GameState; battle: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let now = state;
  while (now.battle?.round === state.battle?.round) {
    const next = play(now, { type: "endTurn", squad: now.battle?.active ?? "" });
    now = next.state;
    events.push(...next.events);
  }
  assert.ok(now.battle);
  return { state: now, battle: now.battle, events };
}
const terrainAt = (battle: BattleState, column: number, row: number) =>
  battle.board[key(column, row) as HexKey]?.terrain;

const WEEDS = { [key(0, 0)]: "deck", [key(1, 0)]: "weed", [key(2, 0)]: "deck", [key(3, 0)]: "deck" };

test("it grows onto the ground beside it after every so many rounds, one hex each time, and hurts who stands there", () => {
  const start = garden(battleOf([at("welder", 0, 0)], [at("welder", 4, 4)]), WEEDS);
  assert.ok(start.battle);
  assert.deepEqual(growingAt(rules, start.battle, 1), []);
  const first = round(start);
  assert.ok(!first.events.some(({ type }) => type === "groundGrew"));
  // Seen while there is still time to leave
  assert.deepEqual(
    growingAt(rules, first.battle, 2)
      .map(({ hex, harm }) => [hexKey(hex), harm])
      .sort(),
    [
      [key(0, 0), 2],
      [key(2, 0), 2],
    ].sort(),
  );
  assert.deepEqual(growsHere(rules, first.battle, fromOffset(2, 0)), { to: "weed", round: 3 });
  assert.equal(growsHere(rules, first.battle, fromOffset(3, 0)), null);
  const second = round(first.state);
  assert.deepEqual(
    [0, 1, 2, 3].map((column) => terrainAt(second.battle, column, 0)),
    ["weed", "weed", "weed", "deck"],
  );
  assert.equal(findSquad(second.battle, "a1")?.health, 18);
  // The display knows only the event
  const grew = second.events.find(({ type }) => type === "groundGrew");
  assert.ok(grew);
  assert.equal(terrainAt(afterEvent(first.battle, grew), 2, 0), "weed");
});

test("neither fire nor what stands there lets it through", () => {
  const start = garden(battleOf([at("welder", 0, 4)], [at("welder", 4, 4)]), WEEDS, {
    fires: { [key(0, 0)]: { harm: 1, until: 2 } },
    obstacles: { [key(2, 0)]: "slab" },
  });
  const { battle } = round(round(start).state);
  assert.deepEqual(
    [0, 1, 2].map((column) => terrainAt(battle, column, 0)),
    ["deck", "weed", "deck"],
  );
});

test("all that hangs together burns down as soon as fire reaches a part of it, and all around it burns", () => {
  const start = garden(
    battleOf([at("slinger", 0, 2)], [at("welder", 4, 0)]),
    { [key(2, 0)]: "weed", [key(3, 0)]: "weed", [key(2, 1)]: "weed", [key(4, 4)]: "weed" },
    { obstacles: { [key(2, 2)]: "canister" } },
  );
  const shoot: Command = { type: "hitObstacle", squad: "a1", target: fromOffset(2, 2) };
  assert.ok(start.battle);
  const { battle, events } = play(start, shoot);
  assert.deepEqual(
    [terrainAt(battle, 2, 0), terrainAt(battle, 3, 0), terrainAt(battle, 2, 1), terrainAt(battle, 4, 4)],
    ["rubble", "rubble", "rubble", "weed"],
  );
  // It stood beside the last hex of it
  assert.deepEqual(battle.fires[key(4, 0)], { harm: 3, until: 2 });
  const burnt = events.filter(({ type }) => type === "groundBurnt");
  assert.equal(burnt.length, 1);
  let shown = start.battle;
  for (const event of events) shown = afterEvent(shown, event);
  assert.deepEqual([shown.board, shown.fires], [battle.board, battle.fires]);
});
