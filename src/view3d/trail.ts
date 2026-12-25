// The bright streak behind a weapon. Like all effects it remembers nothing: the figure is asked where the weapon was at
// the moments before.

import type { Vector3 } from "three";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
} from "three";

export type Edge = { readonly tip: Vector3; readonly inner: Vector3 };

/** Moments back from now that are asked for. */
export const TRACES = 12;
const BRIGHT = 0.42;

export class Trail {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly places = new BufferAttribute(new Float32Array(TRACES * 6), 3);
  private readonly colours = new BufferAttribute(new Float32Array(TRACES * 6), 3);

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", this.places);
    geometry.setAttribute("color", this.colours);
    geometry.setIndex(
      Array.from({ length: TRACES - 1 }, (_, at) => 2 * at).flatMap((at) => [
        ...[at, at + 1, at + 2],
        ...[at + 1, at + 3, at + 2],
      ]),
    );
    const material = new MeshBasicMaterial({
      ...{ vertexColors: true, transparent: true, depthWrite: false },
      ...{ blending: AdditiveBlending, side: DoubleSide, fog: false },
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** From now backwards. `strength`: from 0 to 1. */
  show(edges: readonly Edge[], strength: number): void {
    this.mesh.visible = edges.length === TRACES && strength > 0;
    if (!this.mesh.visible) return;
    edges.forEach(({ tip, inner }, index) => {
      this.places.setXYZ(index * 2, tip.x, tip.y, tip.z);
      this.places.setXYZ(index * 2 + 1, inner.x, inner.y, inner.z);
      const light = BRIGHT * strength * (1 - index / (TRACES - 1)) ** 1.5;
      this.colours.setXYZ(index * 2, light, light, light);
      // Bright at the edge of the blade, lost towards the hand
      this.colours.setXYZ(index * 2 + 1, light * 0.12, light * 0.12, light * 0.15);
    });
    this.places.needsUpdate = true;
    this.colours.needsUpdate = true;
  }

  close(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
