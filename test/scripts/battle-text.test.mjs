import assert from "node:assert/strict";
import { test } from "node:test";
import { battleText, runSteps } from "../../scripts/lib/battle-text.mjs";
import { at, battleOf, rules } from "../fixtures/battle.ts";
import { battles } from "../fixtures/battles.ts";

const start = battleOf([at("welder", 0, 1)], [at("slinger", 2, 1), at("welder", 4, 4)], {
  a1: { health: 5 },
});

test("the board shows terrain, height, squads and the order", () => {
  assert.equal(
    battleText(rules, start.battle),
    [
      "round 1, order d1 a1 d2 | next d1 a1 d2",
      "    0       1       2       3       4",
      " 0  d0      d0      r0      d0      d0",
      " 1      d0:a1   b0      r1*d1   b0      d0",
      " 2  d0      d0      d1      d0      d0",
      " 3      d0      b0      r1      b0      d0",
      " 4  d0      d0      r0      d0      d0:d2",
      "    d deck, r rubble, b bulkhead, s shaft, w wires, g grease, p pad, h hatch, l loose, i lift, e belt, t return-belt, W weed; digit = height, * = active, [ ] = barrier of attacker, defender, v w = traps of them, ! = fire, o = circle, # = obstacle",
      "a1 welder amber 5/20 at 0,1",
      "d1 slinger violet 12/12 at 2,1",
      "d2 welder violet 20/20 at 4,4",
    ].join("\n"),
  );
});

test("steps become commands of the active squad, events become lines", () => {
  const { state, lines } = runSteps(rules, start, "2,2 a1 1,2 d1");
  assert.deepEqual(lines, [
    "d1 moves 2,1 > 2,2",
    "d1 hits a1: -4, 1 left",
    "-- a1",
    "a1 moves 0,1 > 1,2",
    "a1 hits d1: -6, 6 left",
    "d1 strikes back at a1: -4, 0 left",
    "a1 is routed",
    "== defender wins ==",
  ]);
  const text = battleText(rules, state.battle);
  assert.match(text, /^round 1, defender has won\n/);
  assert.match(text, /a1 welder amber 0\/20 routed/);
  assert.doesNotMatch(text, /:a1/);
});

test("turns limit the run, a move does not end a turn", () => {
  const { state, lines } = runSteps(rules, start, "2,2 end 0,0 end", 1);
  assert.deepEqual(lines, ["d1 moves 2,1 > 2,2", "d1 ends its turn", "-- a1"]);
  assert.equal(state.battle.active, "a1");
});

test("illegal and unreadable steps name the step", () => {
  assert.throws(() => runSteps(rules, start, "1,1"), /d1 "1,1": unreachable/);
  assert.throws(() => runSteps(rules, start, "x9"), /cannot read step "x9"/);
});

test("the steps of all named battles are legal", () => {
  for (const { rules, state, steps } of Object.values(battles)) runSteps(rules, state, steps);
});
