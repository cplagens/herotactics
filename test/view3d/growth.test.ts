import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import type { Field } from "../../src/core/map.ts";
import type { Growth } from "../../src/story/types.ts";
import { growthOn } from "../../src/view3d/growth.ts";
import { spaceAt } from "../../src/view3d/space.ts";

const field = { hex: { q: 2, r: 1 }, terrain: "wild", height: 1 } as unknown as Field;
const grow = (...grows: Growth[]) =>
  growthOn([field], { wild: { fill: "#4f7d3c", line: "#2b4a22", grows } as never });

test("bushes and drifts are high enough to be seen, and lower than a figure", () => {
  for (const kind of ["bushes", "mounds"] as const) {
    const [mesh] = grow(kind);
    assert.ok(mesh);
    mesh.geometry.computeBoundingBox();
    const own = mesh.geometry.boundingBox?.max.y ?? 0;
    const matrix = new Matrix4();
    for (let index = 0; index < mesh.count; index++) {
      mesh.getMatrixAt(index, matrix);
      const high = own * new Vector3().setFromMatrixScale(matrix).y;
      assert.ok(high > 0.3 && high < 1.5, `${kind}: ${high}`);
    }
  }
});

test("bushes leave the middle of the hex to the figure", () => {
  const [mesh] = grow("bushes");
  assert.ok(mesh);
  const middle = spaceAt(field.hex, field.height);
  const matrix = new Matrix4();
  for (let index = 0; index < mesh.count; index++) {
    mesh.getMatrixAt(index, matrix);
    assert.ok(new Vector3().setFromMatrixPosition(matrix).distanceTo(middle) > 0.7);
  }
});

test("a story that says nothing gets what the texture is about, and an empty list means nothing", () => {
  const look = { fill: "#4f7d3c", line: "#2b4a22", texture: "stones" } as const;
  assert.equal(growthOn([field], { wild: look as never }).length, 1);
  assert.equal(growthOn([field], { wild: { ...look, grows: [] } as never }).length, 0);
});
