import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../../src/core/apply.ts";
import { battleEvents } from "../../src/core/commands.ts";
import { fromOffset } from "../../src/core/hex.ts";
import { beatsOf } from "../../src/view/beats.ts";
import { spotOf } from "../../src/view/hexLayout.ts";
import { momentsOf } from "../../src/view/moments.ts";
import { at, battleOf, rules } from "../fixtures/battle.ts";

test("a shot leaves the shooter, flies and hits the target", () => {
  const state = battleOf([at("slinger", 0, 2)], [at("welder", 3, 2)]);
  const result = apply(rules, state, { type: "attack", squad: "a1", target: "d1" });
  assert.ok(result.ok && state.battle);
  const [beat] = beatsOf(state.battle, battleEvents(result.events));
  assert.ok(beat);
  const [from, to] = [spotOf(fromOffset(0, 2)), spotOf(fromOffset(3, 2), 0)];
  const moments = momentsOf(beat).map(({ cue, spots, other }) => ({ cue, spots, other }));
  const place = ({ x, y }: { x: number; y: number }) => [x, y];
  assert.deepEqual(
    moments.map(({ cue, spots, other }) => [cue, ...spots.map(place), other && place(other)]),
    [
      ["shoot", place(from), place(to)],
      ["fly", place(to), place(from)],
      ["impact", place(to), place(from)],
    ],
  );
});
