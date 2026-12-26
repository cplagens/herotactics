// The ground of a battlefield: an island of hexes, with holes where a chasm is, and small things that grow on it.
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from "three";
import { hexKey, neighbours } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Theme } from "../story/types.ts";
import { mirroring, setMetal } from "./material.ts";
import { chance, linear, mix, type Rgb, rgbOf } from "./paint.ts";
import { RADIUS, rim, STEP, spaceAt } from "./space.ts";

/** How far down the sides go until they are lost in the dark. */
const DEPTH = 9;
/** The edge of each hex slopes down a little: that alone draws the grid. */
const BEVEL = { inset: 0.93, drop: 0.07 };
/** How wide the pattern on the ground is. */
const PATTERN = 7;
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
  const lists = {
    places: [] as number[],
    normals: [] as number[],
    colours: [] as number[],
    uvs: [] as number[],
    shine: [] as number[],
  };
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
    const { fill = "#888888", line = "#444444", shiny } = look.terrain[terrain] ?? {};
    shine = shiny ? 1 : 0;
    const shade = 0.93 + 0.14 * chance(hex.q, hex.r, 1);
    const top = mix(BLACK, rgbOf(fill), shade);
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
        [top, mix(BLACK, top, lightNext), mix(BLACK, top, light)],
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
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(lists.places, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(lists.normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(lists.colours, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(lists.uvs, 2));
  setMetal(geometry, lists.shine);
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    map: pattern(),
    bumpMap: grain(),
    bumpScale: 1.5,
  });
  const mesh = new Mesh(geometry, mirroring(material, "ground"));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  const group = new Group();
  group.add(mesh, ...growth(solid, look));
  return group;
}

let drawn: CanvasTexture | null = null;
/** Blotches and grains, nearly white: the terrain brings the colour. */
function pattern(): CanvasTexture {
  if (drawn) return drawn;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (pen) {
    pen.fillStyle = "#ececec";
    pen.fillRect(0, 0, size, size);
    const dot = (index: number, radius: number, colour: string) => {
      const [x, y] = [chance(index, radius, 3) * size, chance(index, radius, 4) * size];
      pen.fillStyle = colour;
      // Also beyond the edges, so that it can be repeated
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          pen.beginPath();
          pen.ellipse(x + dx, y + dy, radius, radius * 0.7, index, 0, 2 * Math.PI);
          pen.fill();
        }
      }
    };
    for (let index = 0; index < 90; index++)
      dot(index, 18 + 40 * chance(index, 1, 5), index % 2 ? "#0000000a" : "#ffffff16");
    for (let index = 0; index < 1100; index++)
      dot(index, 0.8 + 1.8 * chance(index, 2, 6), index % 3 ? "#00000024" : "#ffffff40");
  }
  drawn = new CanvasTexture(canvas);
  drawn.colorSpace = SRGBColorSpace;
  drawn.wrapS = RepeatWrapping;
  drawn.wrapT = RepeatWrapping;
  drawn.anisotropy = 4;
  return drawn;
}

let rough: CanvasTexture | null = null;
/** Fine bumps, so that low sun catches the ground: three layers of noise, each twice as fine. */
function grain(): CanvasTexture {
  if (rough) return rough;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (pen) {
    const picture = pen.createImageData(size, size);
    const height = noiseOf(size);
    for (let at = 0; at < size * size; at++) {
      const value = 255 * (height[at] ?? 0);
      picture.data.set([value, value, value, 255], at * 4);
    }
    pen.putImageData(picture, 0, 0);
  }
  rough = new CanvasTexture(canvas);
  rough.wrapS = RepeatWrapping;
  rough.wrapT = RepeatWrapping;
  rough.repeat.set(2, 2);
  rough.anisotropy = 4;
  return rough;
}

/** Row by row from 0 to 1, fits to itself at the edges. `size`: a power of two. */
export function noiseOf(size: number): Float32Array {
  const list = new Float32Array(size * size);
  const layers = [
    { cells: size / 16, part: 0.4 },
    { cells: size / 8, part: 0.35 },
    { cells: size / 4, part: 0.25 },
  ];
  const smooth = (value: number) => value * value * (3 - 2 * value);
  layers.forEach(({ cells, part }, layer) => {
    const at = (x: number, y: number) => chance(x % cells, y % cells, 11 + layer);
    for (let index = 0; index < list.length; index++) {
      const [x, y] = [((index % size) * cells) / size, (Math.floor(index / size) * cells) / size];
      const [left, top] = [Math.floor(x), Math.floor(y)];
      const [dx, dy] = [smooth(x - left), smooth(y - top)];
      const upper = at(left, top) * (1 - dx) + at(left + 1, top) * dx;
      const lower = at(left, top + 1) * (1 - dx) + at(left + 1, top + 1) * dx;
      list[index] = (list[index] ?? 0) + part * (upper * (1 - dy) + lower * dy);
    }
  });
  return list;
}

/** Tufts, pebbles and barbs, by the texture of the terrain. More at the edges: the middle belongs to the figures. */
function growth(fields: readonly Field[], { terrain }: Look): InstancedMesh[] {
  const kinds = [
    {
      texture: "reeds",
      many: 11,
      geometry: new ConeGeometry(0.035, 0.32, 3).translate(0, 0.14, 0),
      ...{ tall: true, lean: 0.5, near: 0.5, bright: 0.15 },
    },
    {
      ...{ texture: "stones", many: 5, geometry: new DodecahedronGeometry(0.11) },
      ...{ tall: false, lean: 3, near: 0.5, bright: 0.15 },
    },
    // Everywhere on the hex and standing straight: nobody shall take it for grass
    {
      ...{ texture: "barbs", many: 14, geometry: new ConeGeometry(0.085, 0.62, 5).translate(0, 0.27, 0) },
      ...{ tall: false, lean: 0.25, near: 0.12, bright: 0.65 },
    },
    // Threads in a tangle, everywhere: this is ground that holds
    {
      ...{ texture: "branches", many: 16, geometry: new CylinderGeometry(0.014, 0.014, 0.75, 3) },
      ...{ tall: false, lean: 3, near: 0.1, bright: 0.65 },
    },
  ] as const;
  return kinds.flatMap(({ texture, many, geometry, tall, lean, near, bright }) => {
    const places = fields.filter((field) => terrain[field.terrain]?.texture === texture);
    if (places.length === 0) return [];
    const mesh = new InstancedMesh(
      geometry,
      new MeshStandardMaterial({ roughness: 1 }),
      places.length * many,
    );
    let index = 0;
    for (const { hex, height, terrain: id } of places) {
      const { fill = "#888888", line = "#444444" } = terrain[id] ?? {};
      for (let one = 0; one < many; one++) {
        const luck = (salt: number) => chance(hex.q * 7 + one, hex.r * 13 - one, salt);
        const [angle, away] = [luck(1) * 2 * Math.PI, RADIUS * (near + (0.82 - near) * luck(2))];
        const spot = spaceAt(hex, height).add(new Vector3(Math.cos(angle) * away, 0, Math.sin(angle) * away));
        const turn = new Quaternion().setFromAxisAngle(
          new Vector3(luck(3) - 0.5, luck(4) - 0.5, luck(5) - 0.5).normalize(),
          lean * luck(6),
        );
        const size = 0.6 + 0.8 * luck(7);
        mesh.setMatrixAt(index, new Matrix4().compose(spot, turn, new Vector3(size, size, size)));
        const [r, g, b] = mix(rgbOf(fill), rgbOf(line), bright + 0.5 * luck(8));
        mesh.setColorAt(index, new Color(linear(r), linear(g), linear(b)));
        index++;
      }
    }
    mesh.castShadow = !tall;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return [mesh];
  });
}
