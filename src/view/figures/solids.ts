// Turns the parts of a figure into flat shapes, as seen from one direction. Knows no canvas: tested without one.
import type { FigureDef, Paint, PartDef, Vec } from "../../story/figure.ts";
import { type Point, project, TILT } from "../hexLayout.ts";
import { along, type Bone, GROUND, type Moment, placed, poseOf } from "./pose.ts";
import type { Build } from "./size.ts";

export type Face = {
  readonly points: readonly Point[];
  /** Flat: how light it is, from 0 to 1. Round: the light runs from one point to the other. */
  readonly light: number | { readonly from: Point; readonly to: Point };
};
export type Solid = {
  readonly paint: Paint;
  readonly outline: readonly Point[];
  readonly faces: readonly Face[];
  /** How close to the eye. */
  readonly depth: number;
  readonly bare: boolean;
};

/** Of its height a figure keeps this much on the screen: what fits to the tilt of the ground. */
const RISE = Math.sqrt(1 - TILT * TILT);
/** Towards the light: from the left of the screen, however the map is turned, like the ground. [right, up, to the eye] */
const LIGHT: Vec = [-0.55, 0.62, 0.56];
const STEPS = 14;

/** From back to front. `heading`: where the figure looks on the screen, 0 = right, clockwise. */
export function solidsOf(
  figure: FigureDef,
  moment: Moment,
  heading: number,
  { size, weapon }: Build,
): Solid[] {
  const pose = poseOf(figure, moment, weapon);
  const eye = eyeFor(heading);
  const ground: Bone = {
    at: GROUND.at,
    axes: [
      [size, 0, 0],
      [0, size, 0],
      [0, 0, size],
    ],
  };
  const sized = ({ at, axes: [f, s, u] }: Bone): Bone => ({
    at: along(ground, at),
    axes: [along(ground, f), along(ground, s), along(ground, u)],
  });
  return figure.parts
    .map((part) => solid(part, sized(pose.get(part.bone ?? "") ?? GROUND), eye))
    .sort((a, b) => a.depth - b.depth);
}

/** What stands under every figure: round or square, so that sides differ without colour. */
export function standOf(round: boolean, heading: number): readonly Solid[] {
  const eye = eyeFor(heading);
  const corners = round
    ? ring(28).map(([x, y]): Vec => [x * STAND, y * STAND, 0])
    : ring(4).map(([x, y]): Vec => [(x - y) * STAND * 0.88, (x + y) * STAND * 0.88, 0]);
  const at = (height: number, scale = 1) =>
    corners.map(([x, y]) => eye([x * scale, y * scale, height]).point);
  const [low, high] = [at(-STAND_HEIGHT), at(0)];
  const flat = (paint: Paint, points: readonly Point[], light: number, bare: boolean): Solid => ({
    paint,
    outline: points,
    faces: [{ points, light }],
    depth: 0,
    bare,
  });
  const nose: readonly Vec[] = [
    [STAND * 0.93, 0, 0],
    [STAND * 0.6, STAND * 0.3, 0],
    [STAND * 0.6, -STAND * 0.3, 0],
  ];
  return [
    flat("faction", hull([...low, ...high]), 0.25, false),
    flat("faction", high, 0.8, false),
    flat(STAND_TOP, at(0, 0.8), 0.6, true),
    flat(
      "faction",
      nose.map((corner) => eye(corner).point),
      0.5,
      true,
    ),
  ];
}
const STAND = 14.5;
const STAND_HEIGHT = 3;
const STAND_TOP: Paint = "#d9cdb0";

type Seen = { readonly point: Point; readonly depth: number };
type Eye = (place: Vec) => Seen;

function eyeFor(heading: number): Eye {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return ([f, s, u]) => {
    const { x, y } = project({ x: f, y: s, height: 0 }, heading);
    return { point: { x, y: y - u * RISE }, depth: (f * sin + s * cos) * RISE + u * TILT };
  };
}

function solid(part: PartDef, bone: Bone, eye: Eye): Solid {
  const see = (place: Vec) => eye(placed(bone, place));
  const make = (outline: readonly Point[], faces: readonly Face[], depth: number): Solid => ({
    paint: part.paint,
    outline,
    faces,
    depth: depth + (part.front ?? 0),
    bare: part.bare ?? false,
  });
  switch (part.shape) {
    case "ball": {
      const { point, depth } = see(part.at);
      const axes = [0, 1, 2].map((axis) => {
        const reach: [number, number, number] = [0, 0, 0];
        reach[axis] = part.size[axis] as number;
        return eye(along(bone, reach)).point;
      });
      const points = ellipse(point, axes);
      return make(points, [{ points, light: across(points) }], depth);
    }
    case "limb": {
      const [from, to] = [see(part.from), see(part.to)];
      const size = thickness(bone);
      const circle = ({ point }: Seen, radius: number) =>
        ring(STEPS).map(([x, y]) => ({ x: point.x + x * radius * size, y: point.y + y * radius * size }));
      const points = hull([...circle(from, part.width[0]), ...circle(to, part.width[1])]);
      return make(
        points,
        [{ points, light: across(points, direction(from, to)) }],
        (from.depth + to.depth) / 2,
      );
    }
    case "tube": {
      const [from, to] = [see(part.from), see(part.to)];
      const sides = uprights(subtract(part.to, part.from));
      const end = (middle: Vec, radius: number) =>
        ring(STEPS).map(([x, y]) => see(combine(middle, sides, x * radius, y * radius)).point);
      const [first, last] = [end(part.from, part.width[0]), end(part.to, part.width[1])];
      const outline = hull([...first, ...last]);
      const cap = to.depth >= from.depth ? last : first;
      const normal = unit(along(bone, subtract(part.to, part.from)));
      const sign = to.depth >= from.depth ? 1 : -1;
      return make(
        outline,
        [
          { points: outline, light: across(outline, direction(from, to)) },
          { points: cap, light: lightOn(normal, sign, eye) },
        ],
        (from.depth + to.depth) / 2,
      );
    }
    case "box": {
      const { at, size } = part;
      const corner = (signs: readonly number[]) =>
        see([
          at[0] + size[0] * (signs[0] as number),
          at[1] + size[1] * (signs[1] as number),
          at[2] + size[2] * (signs[2] as number),
        ]).point;
      const faces: Face[] = [];
      for (const axis of [0, 1, 2]) {
        const normal = unit(bone.axes[axis] as Vec);
        const sign = eye(normal).depth >= 0 ? 1 : -1;
        const points = [
          [1, 1],
          [1, -1],
          [-1, -1],
          [-1, 1],
        ].map(([a = 0, b = 0]) => {
          const signs = [0, 0, 0];
          signs[axis] = sign;
          signs[(axis + 1) % 3] = a;
          signs[(axis + 2) % 3] = b;
          return corner(signs);
        });
        faces.push({ points, light: lightOn(normal, sign, eye) });
      }
      return make(hull(faces.flatMap(({ points }) => points)), faces, see(at).depth);
    }
    case "plate": {
      const seen = part.points.map(see);
      const points = seen.map(({ point }) => point);
      const [a, b, c] = part.points as [Vec, Vec, Vec];
      const normal = unit(along(bone, cross(subtract(b, a), subtract(c, a))));
      const sign = eye(normal).depth >= 0 ? 1 : -1;
      const depth = seen.reduce((sum, place) => sum + place.depth, 0) / seen.length;
      return make(points, [{ points, light: lightOn(normal, sign, eye) }], depth);
    }
  }
}

/** From 0, turned away from the light, to 1. */
function lightOn(normal: Vec, sign: number, eye: Eye): number {
  const { point, depth } = eye(normal);
  const amount = sign * (point.x * LIGHT[0] - point.y * LIGHT[1] + depth * LIGHT[2]);
  return Math.min(1, Math.max(0, 0.45 + 0.5 * amount));
}

/** The light across a round shape: from its edge towards the light to the one opposite, at right angles to `axis`. */
function across(points: readonly Point[], axis: Point | null = null): { from: Point; to: Point } {
  let [x, y] = [-0.66, -0.75];
  if (axis) {
    const side = -axis.y * x + axis.x * y >= 0 ? 1 : -1;
    [x, y] = [-axis.y * side, axis.x * side];
  }
  let [least, most, sumX, sumY] = [Infinity, -Infinity, 0, 0];
  for (const point of points) {
    const way = point.x * x + point.y * y;
    least = Math.min(least, way);
    most = Math.max(most, way);
    sumX += point.x / points.length;
    sumY += point.y / points.length;
  }
  const middle = sumX * x + sumY * y;
  const at = (way: number) => ({ x: sumX + x * (way - middle), y: sumY + y * (way - middle) });
  return { from: at(most), to: at(least) };
}

/** Null if it points at the eye: then there is no side to speak of. */
function direction(from: Seen, to: Seen): Point | null {
  const [x, y] = [to.point.x - from.point.x, to.point.y - from.point.y];
  const length = Math.hypot(x, y);
  return length < 1 ? null : { x: x / length, y: y / length };
}

/** What is seen of an ellipsoid whose half axes end at these points of the screen. */
function ellipse(middle: Point, axes: readonly Point[]): Point[] {
  let [xx, xy, yy] = [0, 0, 0];
  for (const { x, y } of axes) {
    xx += x * x;
    xy += x * y;
    yy += y * y;
  }
  // The root of that matrix maps a circle to the outline
  const root = Math.sqrt(Math.max(0, xx * yy - xy * xy));
  const scale = Math.sqrt(xx + yy + 2 * root) || 1;
  return ring(STEPS + 6).map(([x, y]) => ({
    x: middle.x + ((xx + root) * x + xy * y) / scale,
    y: middle.y + (xy * x + (yy + root) * y) / scale,
  }));
}

const rings = new Map<number, readonly (readonly [number, number])[]>();
function ring(steps: number): readonly (readonly [number, number])[] {
  let points = rings.get(steps);
  if (!points) {
    points = Array.from({ length: steps }, (_, step) => {
      const angle = (step * 2 * Math.PI) / steps;
      return [Math.cos(angle), Math.sin(angle)] as const;
    });
    rings.set(steps, points);
  }
  return points;
}

/** The outline around points. */
export function hull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: readonly Point[]) => {
    const way: Point[] = [];
    for (const point of list) {
      while (way.length > 1 && !leftTurn(way.at(-2) as Point, way.at(-1) as Point, point)) way.pop();
      way.push(point);
    }
    return way.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

const leftTurn = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 1e-9;

const subtract = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function unit(way: Vec): Vec {
  const length = Math.hypot(...way) || 1;
  return [way[0] / length, way[1] / length, way[2] / length];
}
/** Two directions at right angles to this one and to each other. */
function uprights(way: Vec): readonly [Vec, Vec] {
  const first = unit(cross(way, Math.abs(way[2]) > Math.abs(way[0]) ? [1, 0, 0] : [0, 0, 1]));
  return [first, unit(cross(way, first))];
}
const combine = (at: Vec, [a, b]: readonly [Vec, Vec], x: number, y: number): Vec => [
  at[0] + a[0] * x + b[0] * y,
  at[1] + a[1] * x + b[1] * y,
  at[2] + a[2] * x + b[2] * y,
];
/** Round things have one radius: the middle of how much the bone is stretched. */
const thickness = ({ axes: [f, s, u] }: Bone) => (Math.hypot(...f) + Math.hypot(...s) + Math.hypot(...u)) / 3;
