// A figure of the kit: one mesh on a skeleton, and what it is doing at the moment.
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Uint8BufferAttribute,
  Vector3,
} from "three";
import type { Paint } from "../story/figure.ts";
import type { ModelDef } from "../story/model.ts";
import type { Colour } from "../story/types.ts";
import type { Kit, KitClip, KitMesh } from "./kit.ts";
import { metalTest, mixedMaterial, setMetal } from "./material.ts";
import { linear, type Repaint, type Rgb, repainting, rgbOf } from "./paint.ts";
import { haloOf, type Particle } from "./particles.ts";
import { solid } from "./shapes.ts";
import type { Edge } from "./trail.ts";

/** Milliseconds from one movement into the next. */
const BLEND = 130;
/** Eyes of this colour shine. */
const GLOW: Rgb = [255, 255, 119];

const HAND = "handslot.r";
/** What is shorter leaves no streak. */
const SHORT = 0.5;
/** How bright a halo is: a hint, not a lamp. */
const HALO = 0.6;

type Lists = Record<"places" | "normals" | "colours" | "joints" | "weights" | "corners" | "metal", number[]>;
type IsMetal = (colour: Rgb) => boolean;

/** All parts in one, so that a whole figure is a single thing to draw. */
export function figureGeometry(
  kit: Kit,
  model: ModelDef,
  faction: Colour,
  metals: readonly Colour[] = [],
): BufferGeometry {
  const isMetal = metalTest(metals);
  const lists: Lists = {
    ...{ places: [], normals: [], colours: [], joints: [], weights: [], corners: [], metal: [] },
  };
  const repaint = repainting(model.paint ?? [], faction);
  for (const name of model.parts) {
    const part = kit.parts.get(name);
    if (!part) throw new Error(`The kit has no part "${name}"`);
    addMesh(lists, part, repaint, isMetal);
  }
  for (const part of model.extra ?? []) {
    const bone = kit.bones.findIndex(({ name }) => name === part.bone);
    const inverse = kit.bones[bone]?.inverse;
    if (!inverse) throw new Error(`The kit has no bone "${part.bone}"`);
    const rest = new Matrix4().fromArray([...inverse]).invert();
    addSolid(lists, solid(part).applyMatrix4(rest), bone, colourOf(part.paint, faction), isMetal);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(lists.places, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(lists.normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(lists.colours, 3));
  geometry.setAttribute("skinIndex", new Uint8BufferAttribute(lists.joints, 4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute(lists.weights, 4));
  setMetal(geometry, lists.metal);
  geometry.setIndex(lists.corners);
  return geometry;
}

const colourOf = (paint: Paint, faction: Colour) => rgbOf(paint === "faction" ? faction : paint);

export function lightOf(colour: Rgb): Rgb {
  const shines = colour.every((value, at) => Math.abs(value - (GLOW[at] ?? 0)) < 3);
  const by = shines ? 4 : 1;
  return [linear(colour[0]) * by, linear(colour[1]) * by, linear(colour[2]) * by];
}

function addMesh(lists: Lists, part: KitMesh, repaint: Repaint, isMetal: IsMetal): void {
  const start = lists.places.length / 3;
  for (const value of part.places) lists.places.push(value);
  for (const value of part.normals) lists.normals.push(value);
  for (const value of part.joints ?? []) lists.joints.push(value);
  for (const value of part.weights ?? []) lists.weights.push(value);
  for (let at = 0; at < part.colours.length; at += 3) {
    const [r = 0, g = 0, b = 0] = part.colours.subarray(at, at + 3);
    lists.colours.push(...lightOf(repaint([r, g, b])));
    lists.metal.push(isMetal([r, g, b]) ? 1 : 0);
  }
  for (const corner of part.index) lists.corners.push(corner + start);
}

export function addSolid(
  lists: Omit<Lists, "joints" | "weights"> & Partial<Lists>,
  geometry: BufferGeometry,
  bone: number,
  colour: Rgb,
  isMetal: IsMetal,
): void {
  const metal = isMetal(colour) ? 1 : 0;
  const start = lists.places.length / 3;
  const [places, normals] = [geometry.getAttribute("position"), geometry.getAttribute("normal")];
  for (let at = 0; at < places.count; at++) {
    lists.places.push(places.getX(at), places.getY(at), places.getZ(at));
    lists.normals.push(normals.getX(at), normals.getY(at), normals.getZ(at));
    lists.colours.push(...lightOf(colour));
    lists.metal.push(metal);
    lists.joints?.push(bone, 0, 0, 0);
    lists.weights?.push(1, 0, 0, 0);
  }
  const corners = geometry.index
    ? [...geometry.index.array]
    : Array.from({ length: places.count }, (_, at) => at);
  for (const corner of corners) lists.corners.push(corner + start);
}

export class Figure {
  readonly body = new Group();
  readonly material = mixedMaterial();
  private readonly bones: readonly Bone[];
  private readonly halos: readonly { readonly bone: Bone; readonly at: Vector3; readonly halo: Particle }[];
  private readonly head: Bone | undefined;
  private readonly hand: Bone | undefined;
  /** The end of what it holds, seen from the hand. Null: nothing long. */
  private readonly tip: Vector3 | null;
  private clip = "";
  private since = 0;
  /** Turns of all bones: when the clip began, and now. */
  private readonly before: Quaternion[];

  constructor(kit: Kit, geometry: BufferGeometry, def: ModelDef) {
    const { size: [wide, high] = [1, 1], head = 1, halos = [] } = def;
    this.bones = kit.bones.map(({ name, at, turn }) => {
      const bone = new Bone();
      bone.position.set(...at);
      bone.quaternion.set(...turn);
      if (name === "head") bone.scale.setScalar(head);
      return bone;
    });
    const mesh = new SkinnedMesh(geometry, this.material);
    kit.bones.forEach(({ parent }, index) => {
      (this.bones[parent] ?? mesh).add(this.bones[index] as Bone);
    });
    const inverses = kit.bones.map(({ inverse }) => new Matrix4().fromArray([...inverse]));
    mesh.bind(new Skeleton([...this.bones], inverses), new Matrix4());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Its box would have to follow every movement
    mesh.frustumCulled = false;
    this.body.add(mesh);
    this.body.scale.set(wide, high, wide);
    const boneOf = (name: string) => this.bones[kit.bones.findIndex((other) => other.name === name)];
    this.head = boneOf("head");
    this.hand = boneOf(HAND);
    this.tip = tipOf(kit, geometry);
    this.halos = halos.flatMap(({ bone: name, at, colour, size }) => {
      const bone = boneOf(name);
      return bone ? [{ bone, at: new Vector3(...at), halo: haloOf(colour, size, HALO) }] : [];
    });
    this.before = this.bones.map(({ quaternion }) => quaternion.clone());
  }

  /** `time`: from 0 to 1. `passed`: milliseconds since the last call, 0 = without a transition. */
  pose(name: string, clip: KitClip, time: number, passed: number): void {
    if (name !== this.clip) {
      this.clip = name;
      this.since = 0;
      this.bones.forEach(({ quaternion }, index) => void this.before[index]?.copy(quaternion));
    }
    this.since += passed;
    this.bend(clip, time, passed === 0 ? 1 : Math.min(1, this.since / BLEND));
  }

  /** `blend` below 1: still partly as it was when the clip began. */
  private bend(clip: KitClip, time: number, blend: number): void {
    const way = Math.min(1, Math.max(0, time)) * (clip.frames - 1);
    const frame = Math.min(clip.frames - 2, Math.floor(way));
    const part = way - frame;
    const size = this.bones.length * 4;
    this.bones.forEach((bone, index) => {
      const at = frame * size + index * 4;
      NOW.fromArray(clip.turns, at).slerp(NEXT.fromArray(clip.turns, at + size), part);
      const old = this.before[index];
      if (blend < 1 && old) bone.quaternion.copy(old).slerp(NOW, blend);
      else bone.quaternion.copy(NOW);
      if (index > 1) return;
      const spot = (axis: number) => {
        const here = clip.shifts[frame * 6 + index * 3 + axis] ?? 0;
        return here + ((clip.shifts[frame * 6 + 6 + index * 3 + axis] ?? here) - here) * part;
      };
      bone.position.set(spot(0), spot(1), spot(2));
    });
  }

  /** Turns only the head, after `pose`. Radians, to the left if positive. */
  look(angle: number): void {
    this.head?.quaternion.multiply(NOW.setFromAxisAngle(UP, angle));
  }

  /** Where the weapon is at `time` of a clip. Leaves the figure in that pose: `pose` has to follow. */
  edgeAt(clip: KitClip, time: number): Edge | null {
    const { hand, tip } = this;
    if (!hand || !tip) return null;
    this.bend(clip, time, 1);
    hand.updateWorldMatrix(true, false);
    const place = (part: number) => tip.clone().multiplyScalar(part).applyMatrix4(hand.matrixWorld);
    return { tip: place(1), inner: place(0.4) };
  }

  /** What shines on it, and where that is now. */
  lights(): { readonly at: Vector3; readonly halo: Particle }[] {
    return this.halos.map(({ bone, at, halo }) => {
      bone.updateWorldMatrix(true, false);
      return { at: at.clone().applyMatrix4(bone.matrixWorld), halo };
    });
  }

  fade(alpha: number): void {
    this.material.transparent = alpha < 1;
    this.material.opacity = alpha;
  }

  close(): void {
    this.material.dispose();
  }
}
const UP = new Vector3(0, 1, 0);

/** The corner furthest from the hand among those that only the hand moves. */
function tipOf(kit: Kit, geometry: BufferGeometry): Vector3 | null {
  const known = TIPS.get(geometry);
  if (known !== undefined) return known;
  const bone = kit.bones.findIndex(({ name }) => name === HAND);
  const inverse = new Matrix4().fromArray([...(kit.bones[bone]?.inverse ?? [])]);
  const [places, joints] = [geometry.getAttribute("position"), geometry.getAttribute("skinIndex")];
  const tip = new Vector3();
  const corner = new Vector3();
  for (let at = 0; at < places.count; at++) {
    if (joints.getX(at) !== bone) continue;
    corner.fromBufferAttribute(places, at).applyMatrix4(inverse);
    if (corner.lengthSq() > tip.lengthSq()) tip.copy(corner);
  }
  const found = tip.length() > SHORT ? tip : null;
  TIPS.set(geometry, found);
  return found;
}
/** One for each geometry: many figures share it. */
const TIPS = new WeakMap<BufferGeometry, Vector3 | null>();
const [NOW, NEXT] = [new Quaternion(), new Quaternion()];
