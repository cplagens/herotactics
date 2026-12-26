// Which way a current flows or the next gust blows: arrows on the ground, which also say it when nothing moves.
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from "three";
import { DIRECTIONS, type Hex, toOffset } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Look } from "./ground.ts";
import { linear, rgbOf } from "./paint.ts";
import { spaceAt } from "./space.ts";

/** By id of the terrain: the place in DIRECTIONS. */
export type Flows = ReadonlyMap<string, number>;

/** On the ground, one unit long. */
export function flowOf(hex: Hex, to: number): readonly [number, number] {
  const step = DIRECTIONS[to] ?? { q: 1, r: 0 };
  const way = spaceAt({ q: hex.q + step.q, r: hex.r + step.r }, 0)
    .sub(spaceAt(hex, 0))
    .normalize();
  return [way.x, way.z];
}

/** Two on each hex, one behind the other. */
const PLACES = [-0.42, 0.3];

export function arrowsOf(fields: FieldMap, look: Look, flows: Flows): InstancedMesh | null {
  const places = [...fields.values()].filter(({ terrain }) => flows.has(terrain));
  return arrowsOn(
    places,
    ({ terrain }) => flows.get(terrain) ?? 0,
    ({ terrain }) => look.terrain[terrain]?.line ?? "#ffffff",
  );
}

/** Not on every hex: it blows everywhere alike, and the ground has to stay visible. */
export const gustArrows = (fields: FieldMap, to: number, chasms: ReadonlySet<string>): InstancedMesh | null =>
  arrowsOn(
    [...fields.values()].filter(({ hex, terrain }) => {
      const { column, row } = toOffset(hex);
      return row % 2 === 0 && (column + row) % 4 === 0 && !chasms.has(terrain);
    }),
    () => to,
    () => "#ffffff",
  );

function arrowsOn(
  places: readonly Field[],
  wayOf: (field: Field) => number,
  colourOf: (field: Field) => `#${string}`,
): InstancedMesh | null {
  if (places.length === 0) return null;
  // Lies flat and points to +x: two bars that meet. By hand, because a shape would bring its own library along
  const [tip, notch] = [0.42, 0.1];
  const corners = [-1, 1].flatMap((side) => {
    const [a, b, c, d] = [
      [tip, 0, 0],
      [-0.1, 0, 0.5 * side],
      [-0.3, 0, 0.5 * side],
      [notch, 0, 0],
    ] as const;
    return side > 0 ? [d, b, a, d, c, b] : [a, b, d, b, c, d];
  });
  const arrow = new BufferGeometry();
  arrow.setAttribute("position", new Float32BufferAttribute(corners.flat(), 3));
  const material = new MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false });
  const mesh = new InstancedMesh(arrow, material, places.length * PLACES.length);
  places.forEach((field, index) => {
    const { hex, height } = field;
    const [x, z] = flowOf(hex, wayOf(field));
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-z, x));
    const [r, g, b] = rgbOf(colourOf(field));
    PLACES.forEach((ahead, one) => {
      const at = spaceAt(hex, height).add(new Vector3(x * ahead, 0.025, z * ahead));
      const slot = index * PLACES.length + one;
      mesh.setMatrixAt(slot, new Matrix4().compose(at, turn, new Vector3(1, 1, 1)));
      mesh.setColorAt(slot, new Color(linear(r), linear(g), linear(b)));
    });
  });
  mesh.frustumCulled = false;
  return mesh;
}
