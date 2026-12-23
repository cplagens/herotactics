import assert from "node:assert/strict";
import { test } from "node:test";
import {
  playPractice,
  playSim,
  practiceJobs,
  practiceText,
  simBattle,
  simText,
  tierOf,
  withValues,
} from "../../scripts/lib/sim.mjs";
import { rules } from "../fixtures/battle.ts";

const options = { seed: 1, squads: 2, budget: 1 };
const armies = ({ sides, squads }) =>
  Object.fromEntries(
    ["attacker", "defender"].map((side) => [
      sides[side],
      squads.filter((squad) => squad.side === side).map(({ unit }) => unit),
    ]),
  );

test("two battles in a row: same armies, sides swapped; the next two are different ones", () => {
  const [first, second, third] = [0, 1, 2].map((index) => simBattle(rules, { ...options, index }));
  assert.deepEqual(first.sides, { attacker: "amber", defender: "violet" });
  assert.deepEqual(second.sides, { attacker: "violet", defender: "amber" });
  assert.deepEqual(armies(first), armies(second));
  assert.notDeepEqual([armies(third), third.squads], [armies(first), first.squads]);
});

test("armies of one tier only, and factions chosen by name", () => {
  assert.deepEqual([tierOf(rules, "slinger"), tierOf(rules, "launcher")], [1, 2]);
  const { squads } = simBattle(rules, { ...options, squads: 4, index: 0, tier: 2 });
  assert.ok(squads.filter(({ power }) => power === 0).every(({ unit }) => unit === "launcher"));
  assert.throws(() => simBattle(rules, { ...options, index: 0, sides: ["amber"] }), /not two factions/);
});

test("the same battle always gives the same result, and the text sums them up", () => {
  const results = [0, 1].map((index) => playSim(rules, { ...options, index }));
  assert.deepEqual(playSim(rules, { ...options, index: 1 }), results[1]);
  const text = simText(rules, results);
  assert.match(text, /^2 battles\nwins {4}amber \d+ %, violet \d+ %, undecided \d+ %/);
});

test("practice battles: the same seed gives the same result, one line per battle and level", () => {
  const pack = { ...rules, battles: rules.battles.map((def) => ({ ...def, practice: true })) };
  assert.deepEqual(practiceJobs(rules, { battles: 1, seed: 1 }), []);
  const jobs = practiceJobs(pack, { battles: 1, seed: 1 });
  assert.equal(jobs.length, 4 * pack.battles.length);
  const play = (job) =>
    playPractice(pack, pack.battles[0], { ...job, player: job.player === "hard" ? "easy" : "rash" });
  const results = jobs.map(play);
  assert.deepEqual(jobs.map(play), results);
  assert.match(practiceText(jobs, results), /^battle .*\ndrill +easy +\d+ % +\d+ % +\d+\ndrill +normal/);
});

test("maps of practice battles stay out of the balance", () => {
  const [map] = rules.maps;
  const tiny = { ...map, id: "tiny", rows: ["d0"] };
  const lesson = { ...rules.battles[0], id: "lesson", map: "tiny", practice: true };
  // Wide enough that the two starting zones do not overlap
  const wide = { ...map, id: "wide", rows: Array(4).fill("d0 d0 d0 d0 d0 d0 d0") };
  const pack = { ...rules, maps: [tiny, wide], battles: [lesson] };
  for (const index of [0, 2, 4, 6]) {
    assert.ok(Object.keys(simBattle(pack, { ...options, index }).board).length > 1);
  }
});

test("other values for one run: the pack stays as it is, and a typing error is reported", () => {
  const [unit] = rules.units;
  const changed = withValues(rules, [`${unit.id}.attack=99`]);
  assert.equal(changed.units[0].attack, 99);
  assert.notEqual(unit.attack, 99);
  const [ground] = rules.terrain;
  assert.equal(withValues(rules, [`${ground.id}.moveCost=7`]).terrain[0].moveCost, 7);
  for (const wrong of [`${unit.id}.atack=9`, `${unit.id}.attack=x`, "nobody.attack=9"])
    assert.throws(() => withValues(rules, [wrong]), /cannot set/);
});

test("all open maps equally often, with their own win rates", () => {
  const [map] = rules.maps;
  const pack = { ...rules, maps: [map, { ...map, id: "second" }] };
  const results = [0, 1, 2, 3].map((index) => playSim(pack, { ...options, index }));
  assert.deepEqual(
    results.map((result) => result.map),
    [map.id, map.id, "second", "second"],
  );
  assert.match(simText(pack, results), /\n {2}second: amber \d+ %, violet \d+ %\n/);
  assert.equal(playSim(pack, { ...options, index: 0, map: "second" }).map, "second");
  assert.throws(() => simBattle(pack, { ...options, index: 0, map: "nowhere" }), /no open map/);
});
