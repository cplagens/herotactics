// The simple solids of a story as triangles, for what the kit does not have, such as horns. The same shapes as for
// drawn figures (story/figure.ts), but with places as [right, up, forward].
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import type { PartDef, Vec } from "../story/figure.ts";

const UP = new Vector3(0, 1, 0);
const vector = ([x, y, z]: Vec) => new Vector3(x, y, z);

/** Few corners, like the parts of the kit. */
export function solid(part: PartDef): BufferGeometry {
  switch (part.shape) {
    case "ball":
      return new SphereGeometry(1, 10, 7).scale(...part.size).translate(...part.at);
    case "box": {
      const [x, y, z] = part.size;
      return new BoxGeometry(2 * x, 2 * y, 2 * z).translate(...part.at);
    }
    case "limb":
    case "tube": {
      const [from, to] = [vector(part.from), vector(part.to)];
      const way = to.clone().sub(from);
      const [start, end] = part.width;
      const between = from.clone().add(to).multiplyScalar(0.5);
      return new CylinderGeometry(end, start, way.length(), 7)
        .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize()))
        .translate(between.x, between.y, between.z);
    }
    case "plate": {
      const { points } = part;
      const geometry = new BufferGeometry();
      // Seen from both sides
      const corners = points.slice(2).flatMap((_, at) => [0, at + 1, at + 2, 0, at + 2, at + 1]);
      const places = corners.flatMap((corner) => [...(points[corner] ?? [0, 0, 0])]);
      geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
      geometry.computeVertexNormals();
      return geometry;
    }
  }
}
