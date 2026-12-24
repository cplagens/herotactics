// The catalogue of abilities (GAME_DESIGN §6). Units and values: winch, medic, chemist of `mini`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, legalCommands } from "../../../src/core/apply.ts";
import { findSquad, type Squad } from "../../../src/core/battle/state.ts";
import type { Command } from "../../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../../src/core/hex.ts";
import type { GameState } from "../../../src/core/state.ts";
import { at, battleOf, play, raised, refusal, rules, undefended } from "../../fixtures/battle.ts";

const ABILITIES = { pull: 0, push: 1, heal: 0, shield: 1, poison: 0, changeTerrain: 1 };
const use = (name: keyof typeof ABILITIES, column: number, row: number, squad = "a1"): Command => ({
  type: "useAbility",
  squad,
  ability: ABILITIES[name],
  target: fromOffset(column, row),
});
const end = (squad: string): Command => ({ type: "endTurn", squad });
const attack = (squad: string, target: string): Command => ({ type: "attack", squad, target });

function after(start: GameState, command: Command, id: string): Squad {
  const squad = findSquad(play(start, command).battle, id);
  assert.ok(squad);
  return squad;
}

test("pull: towards the user, at most up to the next hex, and it ends the turn", () => {
  const start = battleOf([at("winch", 0, 2)], [at("welder", 4, 2)]);
  const { battle, events } = play(start, use("pull", 4, 2));
  assert.deepEqual(events, [
    {
      type: "squadShoved",
      squad: "a1",
      target: "d1",
      path: [fromOffset(4, 2), fromOffset(3, 2), fromOffset(2, 2)],
    },
    { type: "turnStarted", squad: "d1" },
  ]);
  assert.deepEqual(findSquad(battle, "d1")?.hex, fromOffset(2, 2));

  const near = battleOf([at("winch", 0, 2)], [at("welder", 2, 2)]);
  assert.deepEqual(after(near, use("pull", 2, 2), "d1").hex, fromOffset(1, 2));
  const next = battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]);
  assert.equal(refusal(next, use("pull", 1, 2)), "noEffect");
});

test("push: away from the user, also at an angle between two directions", () => {
  const start = battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]);
  assert.deepEqual(after(start, use("push", 1, 2), "d1").hex, fromOffset(3, 2));
  // Straight down on the screen, two rows apart: ends two rows further down
  const angle = battleOf([at("winch", 2, 0)], [at("welder", 2, 2)]);
  const { hex } = after(angle, use("push", 2, 2), "d1");
  assert.deepEqual(hex, fromOffset(2, 4));
});

test("a shove stops at the edge, at walls and at other squads", () => {
  const edge = battleOf([at("winch", 2, 2)], [at("welder", 3, 2)]);
  assert.deepEqual(after(edge, use("push", 3, 2), "d1").hex, fromOffset(4, 2));
  const outside = battleOf([at("winch", 3, 2)], [at("welder", 4, 2)]);
  assert.equal(refusal(outside, use("push", 4, 2)), "noEffect");
  // The bulkhead at (1,1)
  const wall = battleOf([at("winch", 4, 1)], [at("welder", 2, 1)]);
  assert.equal(refusal(wall, use("push", 2, 1)), "noEffect");

  const from = [at("winch", 0, 2)];
  const squads = [at("welder", 1, 2), at("welder", 2, 2)];
  assert.equal(refusal(battleOf(from, squads), use("push", 1, 2)), "noEffect");
  const routed = battleOf(from, squads, { d2: { health: 0 } });
  assert.deepEqual(after(routed, use("push", 1, 2), "d1").hex, fromOffset(3, 2));
});

test("a shove moves own squads too, but not the user or an empty hex", () => {
  const start = battleOf([at("winch", 0, 2), at("welder", 3, 2)], [at("welder", 4, 4)]);
  assert.deepEqual(after(start, use("pull", 3, 2), "a2").hex, fromOffset(1, 2));
  assert.equal(refusal(start, use("pull", 0, 2)), "noTarget");
  assert.equal(refusal(start, use("pull", 2, 2)), "noTarget");
  assert.equal(refusal(start, use("push", 3, 2)), "outOfRange");
});

test("a fall over a cliff costs 3 health per level, without armour, and ends the shove", () => {
  const start = raised(battleOf([at("winch", 0, 2)], [at("welder", 4, 2)]), 4, 2, 2);
  const { battle, events } = play(start, use("pull", 4, 2));
  assert.deepEqual(events.slice(0, 2), [
    { type: "squadShoved", squad: "a1", target: "d1", path: [fromOffset(4, 2), fromOffset(3, 2)] },
    { type: "squadFell", squad: "d1", deep: false, damage: 6, absorbed: 0, health: 14 },
  ]);
  assert.deepEqual(findSquad(battle, "d1")?.hex, fromOffset(3, 2));
  assert.equal(after(raised(start, 4, 2, 3), use("pull", 4, 2), "d1").health, 11);
});

test("one level is no fall, and a wall two levels high blocks", () => {
  // Over the raised middle: one up, one down
  const hill = battleOf([at("winch", 0, 2)], [at("welder", 1, 2)]);
  const { health, hex } = after(hill, use("push", 1, 2), "d1");
  assert.deepEqual([health, hex], [20, fromOffset(3, 2)]);
  assert.equal(refusal(raised(hill, 2, 2, 2), use("push", 1, 2)), "noEffect");
});

test("a fall can rout a squad and end the battle", () => {
  const start = raised(battleOf([at("winch", 0, 2)], [at("welder", 4, 2)], { d1: { health: 6 } }), 4, 2, 2);
  const { battle, events } = play(start, use("pull", 4, 2));
  assert.deepEqual(events.slice(2), [
    { type: "squadRouted", squad: "d1" },
    { type: "battleEnded", winner: "attacker" },
  ]);
  assert.equal(battle.winner, "attacker");
});

test("change terrain: only what the ability lists, height stays", () => {
  const start = battleOf([at("chemist", 1, 2)], [at("welder", 4, 4)]);
  const { battle, events } = play(start, use("changeTerrain", 2, 2));
  const hex = fromOffset(2, 2);
  assert.deepEqual(battle.board[hexKey(hex)], { hex, terrain: "bulkhead", height: 1 });
  assert.deepEqual(events[0], { type: "terrainChanged", squad: "a1", hex, from: "deck", to: "bulkhead" });
  assert.equal(refusal(start, use("changeTerrain", 1, 1)), "noEffect");
  assert.equal(refusal(start, use("changeTerrain", 4, 2)), "outOfRange");
  assert.equal(refusal(start, use("changeTerrain", -1, 2)), "noTarget");
});

test("change terrain: not under a squad that could not stand there", () => {
  const start = battleOf([at("chemist", 1, 2)], [at("welder", 2, 2), at("welder", 4, 4)]);
  assert.equal(refusal(start, use("changeTerrain", 2, 2)), "occupied");
  assert.equal(refusal(start, use("changeTerrain", 1, 2)), "occupied");
  const routed = battleOf([at("chemist", 1, 2)], [at("welder", 2, 2), at("welder", 4, 4)], {
    d1: { health: 0 },
  });
  assert.equal(refusal(routed, use("changeTerrain", 2, 2)), null);

  // A unit with its own cost for that terrain can stand there
  const units = rules.units.map((unit) =>
    unit.id === "welder" ? { ...unit, moveCosts: { bulkhead: 2 } } : unit,
  );
  assert.ok(apply({ ...rules, units }, start, use("changeTerrain", 2, 2)).ok);
});

test("a shield absorbs damage before health does and stays until used up", () => {
  const start = battleOf([at("medic", 0, 2), at("welder", 1, 2)], [at("welder", 2, 2)]);
  const shielded = play(start, use("shield", 1, 2), end("a2"));
  assert.deepEqual(shielded.events[0], { type: "squadShielded", squad: "a1", target: "a2", shield: 4 });
  const { battle, events } = play(undefended(shielded.state), attack("d1", "a2"));
  assert.partialDeepStrictEqual(
    events.find(({ type }) => type === "squadHit"),
    { damage: 2, absorbed: 4, health: 18 },
  );
  assert.equal(findSquad(battle, "a2")?.shield, 0);
  const strong = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { d1: { shield: 10 } });
  assert.partialDeepStrictEqual(after(strong, attack("a1", "d1"), "d1"), { health: 20, shield: 4 });
});

test("a shield also absorbs a fall", () => {
  const start = raised(
    battleOf([at("winch", 0, 2)], [at("slinger", 4, 4), at("welder", 4, 2)], { d2: { shield: 4 } }),
    4,
    2,
    2,
  );
  const { events } = play(start, end("d1"), use("pull", 4, 2));
  assert.deepEqual(
    events.find(({ type }) => type === "squadFell"),
    { type: "squadFell", squad: "d2", deep: false, damage: 2, absorbed: 4, health: 18 },
  );
});

test("shields do not add up and are for own squads, the user included", () => {
  const squads = [at("medic", 0, 2), at("welder", 1, 2)];
  const start = (shield: number) => battleOf(squads, [at("welder", 2, 2)], { a2: { shield } });
  assert.equal(after(start(3), use("shield", 1, 2), "a2").shield, 4);
  assert.equal(refusal(start(4), use("shield", 1, 2)), "noEffect");
  assert.equal(refusal(start(0), use("shield", 2, 2)), "noTarget");
  assert.equal(after(start(0), use("shield", 0, 2), "a1").shield, 4);
});

test("heal: up to full health, own standing squads only", () => {
  const start = (health: number) =>
    battleOf([at("medic", 0, 2), at("welder", 1, 2)], [at("welder", 0, 3)], { a2: { health } });
  assert.equal(after(start(10), use("heal", 1, 2), "a2").health, 15);
  const { events } = play(start(18), use("heal", 1, 2));
  assert.deepEqual(events[0], { type: "squadHealed", squad: "a1", target: "a2", amount: 2, health: 20 });
  assert.equal(refusal(start(20), use("heal", 1, 2)), "noEffect");
  assert.equal(refusal(start(0), use("heal", 1, 2)), "noTarget");
  assert.equal(refusal(start(10), use("heal", 0, 3)), "noTarget");
});

test("poison hurts at the start of the next turns, without armour, then ends", () => {
  const start = battleOf([at("chemist", 0, 2)], [at("welder", 2, 2)]);
  const { battle, events } = play(start, use("poison", 2, 2), end("d1"), end("a1"), end("d1"), end("a1"));
  assert.deepEqual(events.slice(0, 3), [
    { type: "squadPoisoned", squad: "a1", target: "d1", damage: 3, turns: 2 },
    { type: "turnStarted", squad: "d1" },
    { type: "poisonHurt", squad: "d1", damage: 3, health: 17 },
  ]);
  assert.partialDeepStrictEqual(findSquad(battle, "d1"), { health: 14, poison: null });
});

test("poison passes a shield, and only the stronger one counts", () => {
  const poisoned = (damage: number, turns: number) =>
    battleOf([at("chemist", 0, 2), at("slinger", 0, 0)], [at("welder", 2, 2)], {
      a2: { acted: true },
      d1: { shield: 9, poison: { damage, turns } },
    });
  const start = play(poisoned(1, 3), end("a2")).state;
  assert.partialDeepStrictEqual(after(start, use("poison", 2, 2), "d1"), {
    health: 17,
    poison: { damage: 3, turns: 2 },
  });
  assert.equal(refusal(play(poisoned(3, 2), end("a2")).state, use("poison", 2, 2)), "noEffect");
  assert.equal(refusal(start, use("poison", 0, 0)), "noTarget");
});

test("poison can rout a squad at the start of its turn: the next one acts, or the battle ends", () => {
  const change = { d1: { health: 3, poison: { damage: 3, turns: 2 } } };
  const two = battleOf([at("chemist", 0, 2)], [at("welder", 4, 2), at("welder", 4, 4)], change);
  const { battle, events } = play(two, end("a1"));
  assert.deepEqual(
    events.map(({ type }) => type),
    ["squadDefended", "turnStarted", "poisonHurt", "squadRouted", "turnStarted"],
  );
  assert.equal(battle.active, "d2");
  const last = play(battleOf([at("chemist", 0, 2)], [at("welder", 4, 2)], change), end("a1"));
  assert.equal(last.battle.winner, "attacker");
});

test("an unknown ability is refused, also after a move only the action is left", () => {
  const start = battleOf([at("winch", 0, 2)], [at("welder", 4, 2)]);
  for (const ability of [-1, 2, 0.5]) {
    const command: Command = { type: "useAbility", squad: "a1", ability, target: fromOffset(4, 2) };
    assert.equal(refusal(start, command), "noAbility");
  }
  const moved = play(start, { type: "moveSquad", squad: "a1", to: fromOffset(1, 2) });
  assert.equal(refusal(moved.state, use("pull", 4, 2)), null);
});

test("whole battles with abilities: every offered command is legal, the state stays JSON", () => {
  const units = ["winch", "medic", "chemist", "launcher", "fencer"];
  let state = battleOf(
    units.map((unit, row) => at(unit, 0, row)),
    units.map((unit, row) => at(unit, 4, row)),
  );
  const used = new Set<string>();
  for (let step = 0; step < 300 && !state.battle?.winner; step++) {
    const commands = [...legalCommands(rules, state, "amber"), ...legalCommands(rules, state, "violet")];
    for (const command of commands) assert.equal(refusal(state, command), null);
    // Each ability of each squad once as soon as it is possible, otherwise wander through the commands
    const fresh = commands.find((c) => c.type === "useAbility" && !used.has(`${c.squad} ${c.ability}`));
    const others = commands.filter(({ type }) => type !== "retreat");
    const choice = fresh ?? others[(step * 7) % others.length];
    assert.ok(choice);
    if (choice.type === "useAbility") used.add(`${choice.squad} ${choice.ability}`);
    const { state: next, events } = play(state, choice);
    for (const { type } of events) used.add(type);
    state = next;
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
  }
  const effects = [
    "squadShoved",
    "terrainChanged",
    "squadShielded",
    "squadHealed",
    "squadPoisoned",
    "areaStruck",
    "barrierRaised",
  ];
  for (const type of effects) {
    assert.ok(used.has(type), type);
  }
});
