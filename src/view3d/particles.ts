// Everything small that floats, sparks or shines, in one single thing to draw. Nothing remembers anything: where a particle
// is follows from how old it is, so a moment can be skipped, repeated or played twice as fast.
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
  Vector2,
  type Vector3,
} from "three";
import type { PuffDef } from "../story/effect.ts";
import type { Colour } from "../story/types.ts";
import { chance, linear, type Rgb, rgbOf } from "./paint.ts";

/** At most so many at once: enough for a chain of barrels. */
export const MOST = 900;
const LOWEST = 0.05;

export type Particle = {
  readonly place: readonly [number, number, number];
  readonly size: number;
  /** As light, 0 to 1. */
  readonly colour: Rgb;
  readonly alpha: number;
  readonly glows: boolean;
};

/** Where a cloud comes from, relative to the place where it belongs. */
export type Source = {
  /** On the ground, one unit long: the direction of a blow. */
  readonly towards?: readonly [number, number];
  /** Along a way instead of from one place: its beginning, seen from its end, and how long it takes in milliseconds. */
  readonly way?: { readonly from: readonly [number, number, number]; readonly time: number };
  /** So that two clouds of the same kind differ. */
  readonly seed?: number;
};

/** How long all of a cloud is seen, in milliseconds. */
export const lengthOf = ({ wait = 0, during = 0, lasts }: PuffDef): number => wait + during + lasts;

/** All particles that are seen `age` milliseconds after the beginning. `share`: only a part of them. */
export function puffAt(def: PuffDef, age: number, source: Source = {}, share = 1): Particle[] {
  const { wait = 0, during = 0, lasts } = def;
  const many = Math.ceil(def.many * share);
  const span = source.way?.time ?? during;
  return Array.from({ length: many }, (_, index) => {
    const born = wait + (span * (index + 0.5)) / many;
    return particle(def, index, (age - born) / lasts, source, span > 0 ? (born - wait) / span : 1);
  }).flatMap((one) => one ?? []);
}

/** A cloud that never ends: whoever is over begins again. */
export function driftAt(def: PuffDef, clock: number, source: Source = {}, share = 1): Particle[] {
  const many = Math.ceil(def.many * share);
  return Array.from({ length: many }, (_, index) => {
    const part = clock / def.lasts + index / many;
    // Another place each time, but not another one for each picture
    const round = Math.floor(part) % 97;
    return particle(def, index + round * many, part - Math.floor(part), source, 1);
  }).flatMap((one) => one ?? []);
}

/** `part`: how much of its life is over. `on`: how far along the way it was born. */
function particle(
  { colours, size, from: [wide, high] = [0, 1.2], ...def }: PuffDef,
  index: number,
  part: number,
  { towards = [0, 0], way, seed = 0 }: Source,
  on: number,
): Particle | null {
  if (part < 0 || part >= 1) return null;
  const luck = (salt: number) => chance(index, seed, salt);
  const vary = 0.6 + 0.8 * luck(1);
  const slowing = 1 - (1 - part) ** 2;
  const angle = 2 * Math.PI * (luck(2) + (def.turns ?? 0) * part);
  const away = wide * (def.ring ? 1 : Math.sqrt(luck(3))) + (def.out ?? 0) * vary * slowing;
  const ahead = (def.along ?? 0) * (0.4 + 1.2 * luck(4)) * slowing;
  const [x, y, z] = way?.from ?? [0, 0, 0];
  const left = 1 - on;
  const height = high + (def.up ?? 0) * vary * slowing - (def.falls ?? 0) * part ** 2;
  return {
    place: [
      x * left + Math.cos(angle) * away + towards[0] * ahead,
      y * left + Math.max(LOWEST, height),
      z * left + Math.sin(angle) * away + towards[1] * ahead,
    ],
    size: (size[0] + (size[1] - size[0]) * part) * (0.75 + 0.5 * luck(5)),
    colour: colourAt(colours, part),
    alpha: ((def.thick ?? 100) / 100) * Math.min(1, part * 10) * (1 - part ** 2),
    glows: def.glows === true,
  };
}

const known = new Map<Colour, Rgb>();
export function lit(colour: Colour): Rgb {
  const before = known.get(colour);
  if (before) return before;
  const [r, g, b] = rgbOf(colour);
  const light: Rgb = [linear(r), linear(g), linear(b)];
  known.set(colour, light);
  return light;
}

function colourAt(colours: readonly Colour[], part: number): Rgb {
  const way = part * (colours.length - 1);
  const step = Math.floor(way);
  const from = lit(colours[step] ?? "#ffffff");
  const to = lit(colours[step + 1] ?? colours[step] ?? "#ffffff");
  const at = (index: 0 | 1 | 2) => from[index] + (to[index] - from[index]) * (way - step);
  return [at(0), at(1), at(2)];
}

const VERTEX = `
attribute vec4 tint;
attribute vec2 kind;
uniform float high;
varying vec4 shade;
varying float glow;
void main() {
  shade = tint;
  glow = kind.y;
  vec4 place = modelViewMatrix * vec4(position, 1.0);
  // Towards the eye, or the ground would cut through it
  place.z += 0.5 * min(kind.x, 1.2);
  gl_Position = projectionMatrix * place;
  gl_PointSize = kind.x * projectionMatrix[1][1] * 0.5 * high / gl_Position.w;
}`;
// What glows adds most of its light, the others cover what is behind them: with the colour already multiplied by how thick
// it is, both go in one. Only adding would turn every colour yellow on a green field
const FRAGMENT = `
varying vec4 shade;
varying float glow;
void main() {
  float near = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5));
  float thick = shade.a * mix(smoothstep(0.0, 0.7, near), near * near * (2.0 - near), glow);
  if (thick < 0.004) discard;
  gl_FragColor = vec4(linearToOutputTexel(vec4(shade.rgb, 1.0)).rgb * thick, thick * (1.0 - 0.65 * glow));
}`;

export class Particles {
  readonly points: Points;
  private readonly places = new BufferAttribute(new Float32Array(MOST * 3), 3);
  private readonly tints = new BufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly kinds = new BufferAttribute(new Float32Array(MOST * 2), 2);
  private readonly geometry = new BufferGeometry();
  private readonly material = new ShaderMaterial({
    ...{ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { high: { value: 1 } } },
    ...{ transparent: true, depthWrite: false, toneMapped: false },
    ...{ blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor },
  });
  private count = 0;

  constructor() {
    const lists = { position: this.places, tint: this.tints, kind: this.kinds };
    for (const [name, list] of Object.entries(lists)) {
      list.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, list);
    }
    this.points = new Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    // Over the discs of the figures and the marks on the ground
    this.points.renderOrder = 5;
    this.points.onBeforeRender = (renderer) => {
      const { high } = this.material.uniforms;
      if (high) high.value = renderer.getDrawingBufferSize(SIZE).y;
    };
  }

  begin(): void {
    this.count = 0;
  }

  add({ place: [x, y, z], size, colour: [r, g, b], alpha, glows }: Particle, at: Vector3): void {
    if (this.count === MOST) return;
    this.places.setXYZ(this.count, at.x + x, at.y + y, at.z + z);
    this.tints.setXYZW(this.count, r, g, b, alpha);
    this.kinds.setXY(this.count, size, glows ? 1 : 0);
    this.count++;
  }

  end(): void {
    this.geometry.setDrawRange(0, this.count);
    this.points.visible = this.count > 0;
    if (this.count === 0) return;
    for (const list of [this.places, this.tints, this.kinds]) {
      list.clearUpdateRanges();
      list.addUpdateRange(0, this.count * list.itemSize);
      list.needsUpdate = true;
    }
  }

  close(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
const SIZE = new Vector2();

/** A soft bright spot, such as around the end of a staff. */
export const haloOf = (colour: Colour, size: number, alpha: number): Particle => ({
  ...{ place: [0, 0, 0], size, alpha, glows: true, colour: lit(colour) },
});

/** From one place to another, along the ground. */
export function towardsOf(from: Vector3, to: Vector3): readonly [number, number] {
  const way = to.clone().sub(from).setY(0);
  return way.lengthSq() === 0 ? [0, 0] : [way.normalize().x, way.z];
}
