import assert from "node:assert/strict";
import { test } from "node:test";
import type { FigureDef } from "../../src/story/figure.ts";
import { headingToNearest, turnTowards } from "../../src/view/figures/facing.ts";
import { poseOf } from "../../src/view/figures/pose.ts";
import { buildOf } from "../../src/view/figures/size.ts";
import { solidsOf } from "../../src/view/figures/solids.ts";
import { figures } from "../fixtures/stories/mini/look/figures.ts";

const welder: FigureDef = figures["unit.welder"];
const rest = { clip: "idle", time: 0 } as const;
const plain = { size: 1, weapon: 1 };
const spot = (x: number, y: number) => ({ x, y, height: 0 });
const close = (actual: number | null | undefined, expected: number) =>
  assert.ok(Math.abs((actual ?? Number.NaN) - expected) < 0.001, `${actual} instead of ${expected}`);

/** Where the point of the blade is seen, and what is drawn after it. */
function blade(heading: number) {
  const solids = solidsOf(welder, rest, heading, plain);
  const at = solids.findIndex(({ paint }) => paint === "#ffd34d");
  const tip = solids[at]?.outline[2];
  assert.ok(tip);
  // The body is the only box in the colour of the faction
  return { tip, covers: at > solids.findIndex(({ paint }) => paint === "faction") };
}

test("a figure points where it looks, and what is nearer covers the rest", () => {
  // Designed at 16 forward and 7 to the right
  close(blade(0).tip.x, 16);
  close(blade(Math.PI).tip.x, -16);
  // Looking at the player its right hand is on the left of the screen
  close(blade(Math.PI / 2).tip.x, -7);
  assert.equal(blade(Math.PI / 2).covers, true);
  assert.equal(blade(-Math.PI / 2).covers, false);
});

test("clips start and end at rest, and turn what hangs on a bone", () => {
  const arm = (clip: "strike" | "hurt", time: number) => poseOf(welder, { clip, time }).get("arm")?.axes[0];
  assert.deepEqual(arm("strike", 0), [1, 0, 0]);
  assert.deepEqual(arm("strike", 1), [1, 0, 0]);
  // Bows forward: what pointed ahead points down
  close(arm("strike", 0.35)?.[2], -Math.sin((40 * Math.PI) / 180));
  // A clip the figure does not have
  assert.deepEqual(arm("hurt", 0.5), [1, 0, 0]);
  assert.equal(poseOf(welder, { clip: "idle", time: 7.5 }).get("arm")?.at[2], 22);
});

test("squads look at the nearest enemy and do not twitch between equal ones", () => {
  close(headingToNearest(spot(0, 0), [spot(90, 0), spot(0, 50)], 0), Math.PI / 2);
  const equal = [spot(50, 0), spot(0, 50), spot(-50, 0)];
  close(headingToNearest(spot(0, 0), equal, 1.4), Math.PI / 2);
  close(headingToNearest(spot(0, 0), equal, 0.1), 0);
  close(Math.abs(headingToNearest(spot(0, 0), equal, -3) ?? 0), Math.PI);
  assert.equal(headingToNearest(spot(0, 0), [], 1), null);
});

test("turning takes the short way round", () => {
  assert.ok(turnTowards(3, -3, 20) > 3);
  assert.ok(turnTowards(-3, 3, 20) < -3);
  assert.equal(turnTowards(1, 1.001, 20), 1.001);
});

test("more health makes a bigger figure, more damage a bigger weapon", () => {
  const units = [
    { health: 20, attack: 12 },
    { health: 30, attack: 9 },
    { health: 40, attack: 6 },
  ] as const;
  const [weak, middle, tough] = units.map((unit) => buildOf(unit, units));
  assert.ok(weak && middle && tough);
  assert.ok(weak.size < middle.size && middle.size < tough.size);
  assert.ok(weak.weapon > middle.weapon && middle.weapon > tough.weapon);
  assert.deepEqual(buildOf(units[0], [units[0]]), plain);
  const width = (size: number) => {
    const xs = solidsOf(welder, rest, 0, { size, weapon: 1 }).flatMap(({ outline }) =>
      outline.map(({ x }) => x),
    );
    return Math.max(...xs) - Math.min(...xs);
  };
  close(width(2), 2 * width(1));
});
