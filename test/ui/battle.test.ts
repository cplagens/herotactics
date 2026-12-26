import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, legalCommands } from "../../src/core/apply.ts";
import { foresee } from "../../src/core/battle/foresee.ts";
import { battleGame } from "../../src/core/battle/fromStory.ts";
import type { BattleCommand } from "../../src/core/commands.ts";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import type { GameState } from "../../src/core/state.ts";
import { BASIC, commandAt, commandsOf, onlyEnd, targetHex, wishAt } from "../../src/ui/battle/choice.ts";
import { eventText, foreseenText } from "../../src/ui/battle/eventText.ts";
import { groundAt } from "../../src/ui/battle/groundText.ts";
import { unitLetters } from "../../src/ui/battle/names.ts";
import { previewMarks } from "../../src/ui/battle/preview.ts";
import { squadFacts } from "../../src/ui/battle/squadText.ts";
import { battleFrom, battleHash, isPractice, practiceHash, storyFrom } from "../../src/ui/route.ts";
import { at, battleOf, rules } from "../fixtures/battle.ts";
import mini from "../fixtures/stories/mini/story.ts";

function look(state: GameState, actor: string) {
  assert.ok(state.battle);
  return { battle: state.battle, legal: legalCommands(rules, state, actor) };
}
function run(state: GameState, command: BattleCommand) {
  const result = foresee(rules, state, command);
  assert.ok(result.ok);
  return result.events;
}
function after(state: GameState, command: BattleCommand): GameState {
  const result = foresee(rules, state, command);
  assert.ok(result.ok);
  return result.state;
}

test("the address names story and battle", () => {
  const hash = battleHash("a-b", "c.d");
  assert.deepEqual([storyFrom(hash), battleFrom(hash)], ["a-b", "c.d"]);
  assert.equal(battleFrom("#story=a-b"), null);
  const list = practiceHash("a-b");
  assert.deepEqual(
    [storyFrom(list), battleFrom(list), isPractice(list), isPractice(hash)],
    ["a-b", null, true, false],
  );
});

test("the battle of the story starts as described", () => {
  const [drill] = mini.battles;
  assert.ok(drill);
  const { battle } = battleGame(mini, drill, {
    controllers: { amber: "human", violet: "human" },
    difficulty: "normal",
    seed: 1,
  });
  assert.deepEqual(
    battle?.squads.map(({ id, unit, hex }) => [id, unit, hex]),
    [
      ["a1", "foreman", fromOffset(0, 2)],
      ["a2", "slinger", fromOffset(0, 3)],
      ["d1", "welder", fromOffset(4, 1)],
      ["d2", "launcher", fromOffset(4, 3)],
    ],
  );
});

test("a hex means move, attack or the chosen ability", () => {
  const state = battleOf([at("winch", 1, 2)], [at("welder", 2, 2)]);
  const { battle, legal } = look(state, "amber");
  const enemy = fromOffset(2, 2);
  assert.deepEqual(commandAt(rules, battle, BASIC, legal, enemy), {
    type: "attack",
    squad: "a1",
    target: "d1",
  });
  assert.equal(commandAt(rules, battle, BASIC, legal, fromOffset(0, 2))?.type, "moveSquad");
  const push = { kind: "ability", ability: 1 } as const;
  assert.deepEqual(commandAt(rules, battle, push, legal, enemy), {
    type: "useAbility",
    squad: "a1",
    ability: 1,
    target: enemy,
  });
  assert.equal(commandAt(rules, battle, push, legal, fromOffset(0, 2)), null);
});

test("tapping the active squad ends its turn, but only after its move", () => {
  const state = battleOf([at("slinger", 0, 2)], [at("welder", 4, 2)]);
  const before = look(state, "amber");
  assert.equal(commandAt(rules, before.battle, BASIC, before.legal, fromOffset(0, 2)), null);
  const moved = after(state, { type: "moveSquad", squad: "a1", to: fromOffset(1, 2) });
  const { battle, legal } = look(moved, "amber");
  assert.deepEqual(commandAt(rules, battle, BASIC, legal, fromOffset(1, 2)), {
    type: "endTurn",
    squad: "a1",
  });
});

test("the turn is over by itself only when nothing else is left", () => {
  const state = battleOf([at("welder", 0, 2)], [at("welder", 3, 2)]);
  assert.equal(onlyEnd(look(state, "amber").legal), null);
  const far = after(state, { type: "moveSquad", squad: "a1", to: fromOffset(1, 2) });
  assert.deepEqual(onlyEnd(look(far, "amber").legal), { type: "endTurn", squad: "a1" });
  const near = after(state, { type: "moveSquad", squad: "a1", to: fromOffset(2, 2) });
  assert.equal(onlyEnd(look(near, "amber").legal), null);
  // While it is someone else's turn
  assert.equal(onlyEnd([]), null);
});

test("stepping through targets reaches every legal move and attack, attacks first", () => {
  const { battle, legal } = look(battleOf([at("slinger", 1, 2)], [at("welder", 3, 2)]), "amber");
  const commands = commandsOf(rules, battle, BASIC, legal);
  assert.equal(commands[0]?.type, "attack");
  const others = legal.filter(({ type }) => ["endTurn", "wait", "retreat"].includes(type));
  assert.equal(commands.length, legal.length - others.length);
  assert.ok(commands.every((command) => targetHex(battle, command)));
});

test("where nothing is legal, the rules explain the likely wish", () => {
  const state = battleOf([at("slinger", 0, 2), at("welder", 0, 3)], [at("welder", 4, 2)]);
  const { battle } = look(state, "amber");
  const wish = wishAt(rules, battle, BASIC, fromOffset(4, 2));
  assert.ok(wish);
  assert.deepEqual(apply(rules, state, wish), { ok: false, reason: "outOfRange" });
  assert.equal(wishAt(rules, battle, BASIC, fromOffset(0, 3)), null);
});

test("a healer heals a wounded squad without a button", () => {
  const near = fromOffset(1, 2);
  const far = fromOffset(4, 4);
  const hurt = { health: 5 };
  const state = battleOf(
    [at("medic", 0, 2), at("welder", 1, 2), at("slinger", 0, 1), at("winch", 4, 4)],
    [at("welder", 4, 0)],
    { a1: hurt, a2: hurt, a4: hurt },
  );
  const { battle, legal } = look(after(state, { type: "endTurn", squad: "a3" }), "amber");
  const heal = (target: typeof near) => ({ type: "useAbility", squad: "a1", ability: 0, target });
  assert.deepEqual(commandAt(rules, battle, BASIC, legal, near), heal(near));
  // Itself only with the button: a tap there means something else
  assert.equal(commandAt(rules, battle, BASIC, legal, fromOffset(0, 2)), null);
  // Out of reach: the rules say so. Unhurt: the player only wants to know who that is
  assert.deepEqual(wishAt(rules, battle, BASIC, far), heal(far));
  assert.equal(wishAt(rules, battle, BASIC, fromOffset(0, 1)), null);
});

test("the preview shows both blows, but not the poison of whoever acts next", () => {
  const state = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], {
    d1: { poison: { damage: 3, turns: 2 } },
  });
  assert.ok(state.battle);
  const attack: BattleCommand = { type: "attack", squad: "a1", target: "d1" };
  const done = apply(rules, state, attack);
  assert.ok(done.ok && done.events.some(({ type }) => type === "poisonHurt"));
  const events = run(state, attack);
  assert.deepEqual(
    events.map(({ event }) => event.type),
    ["squadHit", "squadHit"],
  );
  assert.deepEqual(previewMarks(state.battle, events).health, [
    { squad: "a1", before: 20, after: [14, 14] },
    { squad: "d1", before: 20, after: [14, 14] },
  ]);
});

test("with luck the preview names both ends, and what is only possible", () => {
  const start = battleOf([at("welder", 1, 2)], [at("welder", 2, 2)], { d1: { health: 6 } });
  assert.ok(start.battle);
  const battle = { ...start.battle, luck: 15 };
  const events = run({ ...start, battle }, { type: "attack", squad: "a1", target: "d1" });
  assert.deepEqual(previewMarks(battle, events).health, [
    { squad: "a1", before: 20, after: [14, 20] },
    { squad: "d1", before: 6, after: [0, 1] },
  ]);
  assert.deepEqual(
    events.map((event) => foreseenText(mini, battle, event)),
    [
      "Welders → Welders: 5–7 damage, 0–1 left",
      "Possibly: Welders: routed",
      "Possibly: Counterattack Welders → Welders: 4–6 damage, 14–16 left",
      "Possibly: Victory: Amber crew",
    ],
  );
});

test("the preview of a shove shows the way of the target", () => {
  const state = battleOf([at("winch", 1, 2)], [at("welder", 2, 2)]);
  assert.ok(state.battle);
  const target = fromOffset(2, 2);
  const events = run(state, { type: "useAbility", squad: "a1", ability: 1, target });
  const [path] = previewMarks(state.battle, events).paths;
  assert.equal(path?.squad, "d1");
  assert.deepEqual(path?.hexes, [target, fromOffset(3, 2), fromOffset(4, 2)]);
});

test("events are told in the words of the story", () => {
  const state = battleOf([at("welder", 1, 2)], [at("slinger", 2, 2)]);
  assert.ok(state.battle);
  const { battle } = state;
  const hit = { type: "squadHit", squad: "a1", target: "d1", damage: 3, health: 9, counter: false } as const;
  assert.equal(eventText(mini, battle, { ...hit, absorbed: 0 }), "Welders → Slingers: 3 damage, 9 left");
  assert.match(eventText(mini, battle, { ...hit, absorbed: 2 }), /9 left \(shield: 2\)$/);
  assert.equal(eventText(mini, battle, { type: "battleEnded", winner: "defender" }), "Victory: Violet crew");
});

test("the values of a squad begin with whether it strikes from a distance, abilities included", () => {
  const { battle } = look(
    battleOf([at("slinger", 0, 2), at("launcher", 0, 3)], [at("welder", 4, 2)]),
    "amber",
  );
  const kinds = battle.squads.map((squad) => squadFacts(rules, squad)[0]);
  assert.deepEqual(kinds, ["Ranged", "Ranged", "Melee"]);
});

test("no two units share their letters", () => {
  const letters = unitLetters(mini);
  assert.equal(letters.size, mini.units.length + mini.heroes.length);
  assert.equal(new Set(letters.values()).size, letters.size);
  assert.equal(letters.get("welder"), "We");
});

test("a free hex tells what its ground is like, and on the way there only what the preview does not say", () => {
  const { battle } = battleOf([at("welder", 0, 0)], [at("slinger", 4, 4)]);
  assert.ok(battle);
  const hex = fromOffset(2, 0);
  assert.deepEqual(groundAt(rules, battle, hex), {
    name: "Rubble",
    facts: ["Height 0", "Movement cost 2", "Cover 25 % against shots"],
    notes: [],
  });
  const key = hexKey(hex);
  const beside = hexKey(fromOffset(3, 0));
  const field = battle.board[beside];
  assert.ok(field);
  const wild = {
    ...battle,
    fires: { [key]: { harm: 5, until: 2 } },
    board: { ...battle.board, [beside]: { ...field, terrain: "shaft" } },
    closing: { from: 2, to: "wires" },
  };
  const notes = groundAt(rules, wild, hex)?.notes ?? [];
  assert.equal(notes.length, 3);
  assert.match(notes[0] ?? "", /^At the edge/);
  assert.match(notes[1] ?? "", /round 2/);
  assert.match(notes[2] ?? "", /^Fire: costs 5/);
  assert.equal(groundAt(rules, wild, hex, true)?.notes.length, 2);
  assert.equal(groundAt(rules, battle, fromOffset(9, 9)), null);
});
