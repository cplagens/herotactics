// Which way a current flows: arrows on the ground, which also say it when nothing moves.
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
import { DIRECTIONS, type Hex } from "../core/hex.ts";
import type { FieldMap } from "../core/map.ts";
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
  places.forEach(({ hex, height, terrain }, index) => {
    const [x, z] = flowOf(hex, flows.get(terrain) ?? 0);
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-z, x));
    const [r, g, b] = rgbOf(look.terrain[terrain]?.line ?? "#ffffff");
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
