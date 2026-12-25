// Obstacles on the board, and the one that is rolling.
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, Quaternion, Vector3 } from "three";
import type { BattleState } from "../core/battle/state.ts";
import type { Hex } from "../core/hex.ts";
import type { ModelsLook, ThingDef } from "../story/model.ts";
import type { Frame } from "../view/beats.ts";
import { addSolid, lightOf } from "./figure.ts";
import type { Kit } from "./kit.ts";
import { contactOf } from "./light.ts";
import { metalTest, mixedMaterial, setMetal } from "./material.ts";
import { chance, type Rgb, repainting, rgbOf } from "./paint.ts";
import { solid } from "./shapes.ts";
import { spaceAt, spaceOf } from "./space.ts";

/** How far the dark spot under an obstacle looks out from under it. */
const SPREAD = 0.45;

type Solids = Parameters<typeof addSolid>[0];
type Shape = { readonly geometry: BufferGeometry; readonly radius: number };

export class Things {
  readonly group = new Group();
  private readonly kit: Kit;
  private readonly defs: Readonly<Record<string, ThingDef>>;
  private readonly isMetal: ReturnType<typeof metalTest>;
  private readonly heightOf: (hex: Hex) => number;
  private readonly material = mixedMaterial();
  private readonly shapes = new Map<string, Shape>();
  private shown: BattleState["obstacles"] | null = null;
  private readonly standing = new Map<string, Mesh>();
  private rolling: Mesh | null = null;

  constructor(kit: Kit, { obstacles, metals = [] }: ModelsLook, heightOf: (hex: Hex) => number) {
    this.kit = kit;
    this.defs = obstacles;
    this.isMetal = metalTest(metals);
    this.heightOf = heightOf;
  }

  show({ obstacles, board }: BattleState, frame: Frame | null): void {
    if (obstacles !== this.shown) {
      this.shown = obstacles;
      this.group.remove(...this.standing.values());
      this.standing.clear();
      for (const [key, id] of Object.entries(obstacles)) {
        const hex = board[key as keyof typeof board]?.hex;
        if (!hex) continue;
        const mesh = this.meshOf(id);
        mesh.position.copy(spaceAt(hex, this.heightOf(hex)));
        mesh.rotation.y = this.turnOf(id, hex);
        const { max } = this.shapeOf(id).geometry.boundingBox ?? { max: new Vector3(1, 1, 1) };
        mesh.add(contactOf(max.x + SPREAD, max.z + SPREAD));
        this.standing.set(key, mesh);
        this.group.add(mesh);
      }
    }
    const { rolling } = frame ?? {};
    if (!rolling) {
      if (this.rolling) this.group.remove(this.rolling);
      this.rolling = null;
      for (const mesh of this.standing.values()) mesh.visible = true;
      return;
    }
    const { obstacle, from, at, towards, part, steps } = rolling;
    const start = this.standing.get(`${from.q},${from.r}`);
    if (start) start.visible = false;
    if (!this.rolling) {
      this.rolling = this.meshOf(obstacle);
      this.group.add(this.rolling);
    }
    // On its side, turning around the axis across its way
    const { radius } = this.shapeOf(obstacle);
    const goal = spaceOf(towards);
    const way = goal.sub(spaceAt(from, this.heightOf(from))).setY(0);
    const across = new Vector3(way.z, 0, -way.x).normalize();
    const lying = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), across);
    const angle = (way.length() * part) / radius;
    this.rolling.quaternion.setFromAxisAngle(across, angle).multiply(lying);
    this.rolling.position.copy(spaceOf(at));
    this.rolling.position.y += radius + 0.12 * Math.abs(Math.sin(part * steps * Math.PI));
    // It stands on its foot, but turns around its middle
    const { max, min } = this.shapeOf(obstacle).geometry.boundingBox ?? { max: goal, min: goal };
    this.rolling.position.addScaledVector(across, -(max.y - min.y) / 2);
  }

  private turnOf(id: string, { q, r }: Hex): number {
    const turn = this.defs[id]?.turn;
    return turn === undefined ? chance(q, r, 9) * 2 * Math.PI : (turn * Math.PI) / 180;
  }

  private meshOf(id: string): Mesh {
    const mesh = new Mesh(this.shapeOf(id).geometry, this.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private shapeOf(id: string): Shape {
    const known = this.shapes.get(id);
    if (known) return known;
    const def = this.defs[id];
    if (!def) throw new Error(`There is no model for the obstacle "${id}"`);
    const lists = { places: [], normals: [], colours: [], metal: [], corners: [] } as Solids;
    if (def.thing) this.addThing(lists, def, def.thing);
    for (const part of def.extra ?? []) {
      const shines = (colour: Rgb) => def.shines === true && this.isMetal(colour);
      addSolid(lists, solid(part), 0, rgbOf(part.paint === "faction" ? "#888888" : part.paint), shines);
    }
    const geometry = geometryOf(lists);
    geometry.computeBoundingBox();
    const { max, min } = geometry.boundingBox ?? { max: new Vector3(1, 1, 1), min: new Vector3() };
    const shape = { geometry, radius: (max.x - min.x) / 2 };
    this.shapes.set(id, shape);
    return shape;
  }
  /** Out of the kit: painted, in its size, in the middle of its hex and on the ground. */
  private addThing(lists: Solids, def: ThingDef, name: string): void {
    const mesh = this.kit.things.get(name);
    if (!mesh) throw new Error(`The kit has no thing "${name}"`);
    const repaint = repainting(def.paint ?? [], "#888888");
    for (let at = 0; at < mesh.colours.length; at += 3) {
      const [r = 0, g = 0, b = 0] = mesh.colours.subarray(at, at + 3);
      lists.colours.push(...lightOf(repaint([r, g, b])));
      lists.metal.push(def.shines && this.isMetal([r, g, b]) ? 1 : 0);
    }
    const [wide, high] = typeof def.size === "number" ? [def.size, def.size] : (def.size ?? [1, 1]);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(mesh.places, 3));
    geometry.setAttribute("normal", new Float32BufferAttribute(mesh.normals, 3));
    geometry.setIndex([...mesh.index]);
    geometry.scale(wide, high, wide);
    if (wide !== high) geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const { max, min } = geometry.boundingBox ?? { max: new Vector3(1, 1, 1), min: new Vector3() };
    geometry.translate(-(max.x + min.x) / 2, -min.y, -(max.z + min.z) / 2);
    for (const value of geometry.getAttribute("position").array) lists.places.push(value);
    for (const value of geometry.getAttribute("normal").array) lists.normals.push(value);
    lists.corners.push(...mesh.index);
  }
}

function geometryOf({ places, normals, colours, metal, corners }: Solids): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colours, 3));
  setMetal(geometry, metal);
  geometry.setIndex(corners);
  return geometry;
}
