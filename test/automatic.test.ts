import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import { playBattle } from "../src/ai/battle/skill.ts";
import { createAutomatic } from "../src/automatic.ts";
import type { Command } from "../src/core/commands.ts";
import type { Controller } from "../src/core/state.ts";
import { type ChooseCommand, localSession } from "../src/session/local.ts";
import type { SessionView } from "../src/session/session.ts";
import { at, battleOf, rules } from "./fixtures/battle.ts";

const plays: ChooseCommand = async (view) => playBattle(rules, view);
const fail = (error: unknown) => assert.fail(String(error));

/** Shows every update at once, as with animations off. */
function open(violet: Controller, choose: ChooseCommand = plays) {
  const state = battleOf([at("slinger", 1, 2)], [at("welder", 3, 2)]);
  const session = localSession({
    rules,
    state: { ...state, controllers: { amber: "human", violet } },
    ai: plays,
    onError: fail,
  });
  let shown: SessionView = session.view();
  const sent: Command[] = [];
  const automatic = createAutomatic({
    choose,
    shown: () => shown,
    send(command) {
      sent.push(command);
      session.send(command).catch(fail);
    },
    onError: fail,
  });
  session.subscribe(({ view }) => {
    shown = view;
    automatic.go();
  });
  session.start();
  return { session, automatic, sent };
}
async function until(done: () => boolean) {
  for (let i = 0; i < 2000 && !done(); i++) await settle();
  assert.ok(done());
}

test("the AI plays the own side to the end of the battle", async () => {
  const { session, automatic } = open("ai");
  automatic.toggle("amber");
  automatic.go();
  await until(() => session.view().state.battle?.winner !== null);
});

test("two people on one device: only the side that was handed over plays by itself", async () => {
  const { session, automatic, sent } = open("human");
  automatic.toggle("amber");
  automatic.go();
  await until(() => session.view().viewer === "violet");
  const before = sent.length;
  for (let i = 0; i < 20; i++) await settle();
  assert.equal(sent.length, before);
  assert.equal(session.view().active, "violet");
});

test("whoever takes over again is not overruled by a late answer, and can hand over once more", async () => {
  const answers: ((command: Command) => void)[] = [];
  const { automatic, sent } = open("ai", () => new Promise((resolve) => answers.push(resolve)));
  const end: Command = { type: "endTurn", squad: "a1" };
  automatic.toggle("amber");
  automatic.go();
  automatic.go();
  assert.equal(answers.length, 1);
  automatic.toggle("amber");
  answers[0]?.(end);
  await settle();
  assert.deepEqual(sent, []);
  automatic.toggle("amber");
  automatic.go();
  answers[1]?.(end);
  await settle();
  assert.deepEqual(sent, [end]);
});
