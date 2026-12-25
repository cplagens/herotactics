// What flies and what goes off. Everything follows from how far a moment is, so it can be skipped and repeated.
import {
  AdditiveBlending,
  CapsuleGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  RingGeometry,
  Vector3,
} from "three";
import type { Frame } from "../view/beats.ts";
import { chance } from "./paint.ts";
import { spaceOf } from "./space.ts";

const SPARKS = 26;
/** A blast reaches its neighbours: so far go sparks and wave. */
const REACH = 3.4;

type Burst = {
  readonly group: Group;
  readonly flash: Mesh;
  readonly wave: Mesh;
  readonly sparks: readonly Mesh[];
};

export class Effects {
  readonly group = new Group();
  private readonly shot: Mesh;
  /** Always there: another light would make three.js build all materials anew. */
  private readonly light = new PointLight("#ffb050", 0, 16, 1.4);
  private readonly bursts: Burst[] = [];
  private last: Vector3 | null = null;

  constructor() {
    this.shot = new Mesh(new CapsuleGeometry(0.07, 0.75, 3, 8), glowing("#ffe6a0"));
    this.shot.visible = false;
    this.group.add(this.shot, this.light);
  }

  /** Returns how much the ground trembles. `flies`: whether a shot is something in the air. */
  show(frame: Frame | null, flies = true): number {
    this.fly(flies ? frame : null);
    const bursts = frame?.bursts ?? [];
    let shake = 0;
    this.light.intensity = 0;
    bursts.forEach(({ at, part }, index) => {
      const burst = this.bursts[index] ?? this.create();
      this.bursts[index] = burst;
      const place = spaceOf(at);
      this.explode(burst, place, part);
      this.light.position.copy(place).setY(place.y + 2);
      this.light.intensity = 120 * (1 - part) ** 3;
      shake = Math.max(shake, 0.16 * (1 - part) ** 3 * Math.sin(part * 70));
    });
    for (const { group } of this.bursts.slice(bursts.length)) group.visible = false;
    return shake;
  }

  private fly(frame: Frame | null): void {
    const { shot } = this;
    if (!frame?.shot) {
      shot.visible = false;
      this.last = null;
      return;
    }
    const at = spaceOf(frame.shot);
    at.y += 1.25;
    const way = this.last ? at.clone().sub(this.last) : null;
    // Without a direction it would point upwards for a moment
    shot.visible = way !== null && way.lengthSq() > 0;
    if (way && shot.visible) shot.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way.normalize());
    shot.position.copy(at);
    this.last = at;
  }

  private create(): Burst {
    const group = new Group();
    const flash = new Mesh(new IcosahedronGeometry(1, 2), glowing("#ffd27a"));
    const wave = new Mesh(new RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), glowing("#ffb45a"));
    const spark = new IcosahedronGeometry(0.17, 0);
    const colours = ["#ffcf6a", "#ff8a3a", "#5a4a42"];
    const sparks = Array.from(
      { length: SPARKS },
      (_, index) => new Mesh(spark, glowing(colours[index % 3] ?? "", index % 3 < 2)),
    );
    group.add(flash, wave, ...sparks);
    this.group.add(group);
    return { group, flash, wave, sparks };
  }

  private explode({ group, flash, wave, sparks }: Burst, place: Vector3, part: number): void {
    group.visible = part < 1;
    group.position.copy(place).setY(place.y + 0.4);
    const out = 1 - (1 - part) ** 3;
    flash.scale.setScalar(0.4 + 1.9 * out);
    fade(flash, Math.max(0, 1 - part * 2.2));
    wave.scale.setScalar(0.3 + REACH * out);
    fade(wave, 0.8 * (1 - part));
    sparks.forEach((spark, index) => {
      const angle = chance(index, 1, 1) * 2 * Math.PI;
      const far = REACH * (0.35 + 0.75 * chance(index, 2, 2)) * out;
      const high = 2 + 4 * chance(index, 3, 3);
      spark.position.set(
        Math.cos(angle) * far,
        Math.max(-0.3, high * part - 6.5 * part * part),
        Math.sin(angle) * far,
      );
      spark.rotation.set(part * 9, index, part * 7);
      spark.scale.setScalar(1.4 - part);
      fade(spark, 1 - part ** 2);
    });
  }
}

function glowing(colour: string, adds = true): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ color: new Color(colour), transparent: true, depthWrite: false });
  if (adds) material.blending = AdditiveBlending;
  return material;
}

function fade({ material }: Mesh, alpha: number): void {
  if (material instanceof MeshBasicMaterial) material.opacity = alpha;
}
