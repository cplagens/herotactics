// The ground of a battlefield: an island of hexes, with holes where a chasm is, and small things that grow on it.
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { hexKey, neighbours } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Surface, Theme } from "../story/types.ts";
import { growthOn } from "./growth.ts";
import { mirroring, setMetal } from "./material.ts";
import { chance, linear, mix, type Rgb, rgbOf } from "./paint.ts";
import { rim, STEP, spaceAt } from "./space.ts";
import { PATTERN, patchAt, surfaceOf } from "./surfaces.ts";

/** How far down the sides go until they are lost in the dark. */
const DEPTH = 9;
/** The edge of each hex slopes down a little: that alone draws the grid. */
const BEVEL = { inset: 0.93, drop: 0.07 };
/** How much of another colour the patches bring that run over several hexes: of the one the story gives, or of the lines. */
const PATCHES = { given: 0.75, plain: 0.16 };
/** Of the light that a corner loses at the foot of something high, and in the furrow between two hexes. */
const CORNER = { foot: 0.42, furrow: 0.2 };
const OUTER = rim();
const INNER = rim(BEVEL.inset);

const BLACK: Rgb = [0, 0, 0];

export type Look = Pick<Theme, "terrain" | "colours">;

/** Between two edges, how much light is left. `rise`: levels that the hex beyond an edge lies higher. */
export function cornerLight(rise: number, otherRise: number): number {
  return 1 - CORNER.foot * Math.min(1, (rise + otherRise) / 2);
}

/** `isDeep`: terrain without a floor. */
export function groundOf(fields: FieldMap, look: Look, isDeep: (terrain: string) => boolean): Group {
  /** One for each kind of surface, because each has a picture of its own. */
  const all = new Map<Surface, Lists>();
  let lists = empty();
  let shine = 0;
  const dark = rgbOf(look.colours.background);
  const add = (corners: readonly Vector3[], colours: readonly Rgb[]) => {
    const [a, b, c] = corners as [Vector3, Vector3, Vector3];
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    corners.forEach((corner, index) => {
      lists.places.push(corner.x, corner.y, corner.z);
      lists.normals.push(normal.x, normal.y, normal.z);
      const [r, g, b] = colours[index] ?? dark;
      lists.shine.push(normal.y > 0.5 ? shine : 0);
      lists.colours.push(linear(r), linear(g), linear(b));
      const flat = normal.y > 0.5;
      lists.uvs.push(
        (flat ? corner.x : corner.x + corner.z) / PATTERN,
        (flat ? corner.z : corner.y) / PATTERN,
      );
    });
  };
  const solid = [...fields.values()].filter(({ terrain }) => !isDeep(terrain));
  for (const field of solid) {
    const { hex, height, terrain } = field;
    const {
      fill = "#888888",
      line = "#444444",
      other,
      surface = "plain",
      shiny,
    } = look.terrain[terrain] ?? {};
    shine = shiny ? 1 : 0;
    lists = all.get(surface) ?? empty();
    all.set(surface, lists);
    const shade = 0.93 + 0.14 * chance(hex.q, hex.r, 1);
    const top = mix(BLACK, rgbOf(fill), shade);
    const second = mix(BLACK, rgbOf(other ?? line), shade);
    const share = other ? PATCHES.given : PATCHES.plain;
    /** The colour of the ground at a place, the same for all hexes that meet there. */
    const tint = ({ x, z }: Vector3) => mix(top, second, share * patchAt(x, z));
    const edge = mix(top, rgbOf(line), 0.45);
    const wall = mix(top, rgbOf(line), 0.75);
    const middle = spaceAt(hex, height);
    const at = ([x, z]: readonly [number, number], y: number) => middle.clone().add(new Vector3(x, y, z));
    const beside = neighbours(hex).map((other) => fields.get(hexKey(other)));
    // Edge by edge, as the corners run: how far the neighbour rises above this one
    const rises = OUTER.map((_, index) => Math.max(0, (beside[(7 - index) % 6]?.height ?? 0) - height));
    const lit = OUTER.map((_, index) => cornerLight(rises[index] ?? 0, rises[(index + 5) % 6] ?? 0));
    for (let index = 0; index < 6; index++) {
      const next = (index + 1) % 6;
      const [inner, innerNext] = [INNER[index], INNER[next]] as const;
      const [outer, outerNext] = [OUTER[index], OUTER[next]] as const;
      if (!inner || !innerNext || !outer || !outerNext) continue;
      const [light, lightNext] = [lit[index] ?? 1, lit[next] ?? 1];
      const [near, nearNext] = [mix(BLACK, edge, light), mix(BLACK, edge, lightNext)];
      const furrow = 1 - CORNER.furrow;
      const [deep, deepNext] = [mix(BLACK, near, furrow), mix(BLACK, nearNext, furrow)];
      add(
        [middle, at(innerNext, 0), at(inner, 0)],
        [tint(middle), mix(BLACK, tint(at(innerNext, 0)), lightNext), mix(BLACK, tint(at(inner, 0)), light)],
      );
      const [a, b, c, d] = [
        at(inner, 0),
        at(innerNext, 0),
        at(outerNext, -BEVEL.drop),
        at(outer, -BEVEL.drop),
      ];
      add([a, b, c], [near, nearNext, deepNext]);
      add([a, c, d], [near, deepNext, deep]);
      // Corners run clockwise from the back, neighbours counter-clockwise from the east
      const other = beside[(7 - index) % 6];
      const open = !other || isDeep(other.terrain);
      if (!open && other.height >= height) continue;
      const floor = open ? -DEPTH : -(height - other.height) * STEP - BEVEL.drop;
      const [e, f] = [at(outerNext, floor), at(outer, floor)];
      const foot = open ? dark : mix(wall, dark, 0.45);
      add([d, c, e], [wall, wall, foot]);
      add([d, e, f], [wall, foot, foot]);
    }
  }
  const group = new Group();
  for (const [surface, list] of all) group.add(meshOf(surface, list));
  group.add(...growthOn(solid, look.terrain));
  return group;
}

type Lists = Record<"places" | "normals" | "colours" | "uvs" | "shine", number[]>;
const empty = (): Lists => ({ places: [], normals: [], colours: [], uvs: [], shine: [] });

function meshOf(surface: Surface, { places, normals, colours, uvs, shine }: Lists): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  setMetal(geometry, shine);
  const picture = surfaceOf(surface);
  const material = new MeshStandardMaterial({
    ...{ vertexColors: true, roughness: 0.92 },
    ...{ map: picture, bumpMap: picture, bumpScale: 2 },
  });
  const mesh = new Mesh(geometry, mirroring(material, "ground"));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}
