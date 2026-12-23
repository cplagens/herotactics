import assert from "node:assert/strict";
import { test } from "node:test";
import {
  distance,
  findPath,
  fromOffset,
  type Hex,
  headingOf,
  hexKey,
  line,
  neighbours,
  reachable,
  type StepCost,
  sameHex,
} from "../../src/core/hex.ts";

const at = (q: number, r: number): Hex => ({ q, r });
const origin = at(0, 0);

/** Open ground of the given radius around the origin; `special` overrides the cost of single hexes. */
const ground =
  (radius: number, special: Record<string, number | null> = {}): StepCost =>
  (_from, to) => {
    if (distance(origin, to) > radius) return null;
    const cost = special[hexKey(to)];
    return cost === undefined ? 1 : cost;
  };

const area = (radius: number): Hex[] => {
  const hexes: Hex[] = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = -radius; r <= radius; r++) {
      if (distance(origin, at(q, r)) <= radius) hexes.push(at(q, r));
    }
  }
  return hexes;
};

test("neighbours are six different hexes at distance 1, opposite ones two apart", () => {
  const around = neighbours(at(2, -1));
  assert.equal(new Set(around.map(hexKey)).size, 6);
  assert.ok(around.every((hex) => distance(at(2, -1), hex) === 1));
  for (let i = 0; i < 3; i++) {
    assert.equal(distance(around[i] as Hex, around[i + 3] as Hex), 2);
  }
});

test("distance counts steps in every direction", () => {
  assert.equal(distance(origin, origin), 0);
  assert.equal(distance(origin, at(3, 0)), 3);
  assert.equal(distance(origin, at(2, 2)), 4);
  assert.equal(distance(origin, at(3, -3)), 3);
  assert.equal(distance(at(-2, 1), at(1, -3)), 4);
});

test("line follows a straight axis", () => {
  assert.deepEqual(line(at(-1, 1), at(2, 1)), [at(-1, 1), at(0, 1), at(1, 1), at(2, 1)]);
  assert.deepEqual(line(origin, origin), [origin]);
});

test("line is connected, as short as possible and the same in both directions", () => {
  const start = at(1, -2);
  for (const end of area(7)) {
    const hexes = line(start, end);
    assert.equal(hexes.length, distance(start, end) + 1);
    assert.deepEqual(hexes[0], start);
    assert.deepEqual(hexes.at(-1), end);
    for (let i = 1; i < hexes.length; i++) assert.equal(distance(hexes[i - 1] as Hex, hexes[i] as Hex), 1);
    assert.deepEqual(line(end, start).reverse(), hexes);
  }
});

test("findPath on open ground is as long as the distance", () => {
  for (const goal of area(4)) {
    const path = findPath(origin, goal, ground(4));
    assert.equal(path?.cost, distance(origin, goal));
    assert.equal(path?.hexes.length, distance(origin, goal) + 1);
  }
});

test("findPath goes around walls and expensive hexes", () => {
  const wall = findPath(origin, at(2, 0), ground(3, { "1,0": null }));
  assert.equal(wall?.cost, 3);
  assert.ok(wall?.hexes.every((hex) => !sameHex(hex, at(1, 0))));

  assert.equal(findPath(origin, at(2, 0), ground(3, { "1,0": 2 }))?.cost, 3);
  assert.equal(findPath(origin, at(2, 0), ground(3, { "1,0": 9 }))?.cost, 3);
});

test("findPath returns null when the goal is closed off", () => {
  const ring = Object.fromEntries(neighbours(at(2, 0)).map((hex) => [hexKey(hex), null]));
  assert.equal(findPath(origin, at(2, 0), ground(4, ring)), null);
  assert.equal(findPath(origin, at(9, 0), ground(4)), null);
});

test("the cost may depend on the direction of the step", () => {
  const uphill: StepCost = (from, to) => (distance(origin, to) > 3 ? null : to.q > from.q ? 3 : 1);
  assert.equal(findPath(origin, at(1, 0), uphill)?.cost, 3);
  assert.equal(findPath(at(1, 0), origin, uphill)?.cost, 1);
});

test("reachable keeps to the budget and leads back to the start", () => {
  const open = reachable(origin, 2, ground(5));
  assert.equal(open.size, 19);
  assert.deepEqual(open.get("0,0"), { hex: origin, cost: 0, from: null });

  const swamp = reachable(origin, 2, ground(5, { "1,0": 3 }));
  assert.equal(swamp.has("1,0"), false);
  assert.equal(swamp.has("2,0"), false);
  for (const { cost, from } of open.values()) {
    if (from) assert.equal(open.get(hexKey(from))?.cost, cost - 1);
  }
});

test("reachable and findPath agree on mixed ground", () => {
  const mixed: StepCost = (_from, to) =>
    distance(origin, to) > 5 ? null : (to.q * 7 + to.r * 13 + 200) % 5 || null;
  const all = reachable(origin, 1000, mixed);
  assert.ok(all.size > 20);
  for (const { hex, cost } of all.values()) {
    const path = findPath(origin, hex, mixed);
    assert.equal(path?.cost, cost);
    let sum = 0;
    for (let i = 1; i < path.hexes.length; i++) {
      sum += mixed(path.hexes[i - 1] as Hex, path.hexes[i] as Hex) ?? Number.NaN;
    }
    assert.equal(sum, cost);
  }
});

test("rows of a map become neighbouring hexes, odd rows shifted to the right", () => {
  assert.deepEqual(fromOffset(0, 0), at(0, 0));
  assert.deepEqual(fromOffset(3, 0), at(3, 0));
  // Below (1, 0) lie column 0 and 1 of the shifted row 1
  assert.equal(distance(fromOffset(1, 0), fromOffset(0, 1)), 1);
  assert.equal(distance(fromOffset(1, 0), fromOffset(1, 1)), 1);
  assert.equal(distance(fromOffset(1, 0), fromOffset(2, 1)), 2);
  // Below (1, 1) lie column 1 and 2 of row 2
  assert.equal(distance(fromOffset(1, 1), fromOffset(1, 2)), 1);
  assert.equal(distance(fromOffset(1, 1), fromOffset(2, 2)), 1);
  assert.equal(distance(fromOffset(1, 1), fromOffset(0, 2)), 2);
});

test("a heading is the direction that leads closest, also between two of them", () => {
  const start = at(3, 3);
  for (const [index, next] of neighbours(start).entries()) {
    assert.equal(headingOf(start, next), index);
    assert.equal(headingOf(start, at(start.q + 5 * (next.q - 3), start.r + 5 * (next.r - 3))), index);
  }
  assert.equal(headingOf(start, at(9, 2)), 0);
});
