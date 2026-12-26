// Small things on the ground: tufts, flowers, pebbles, bushes, drifts of snow. They say from afar what a hex is like. The middle
// belongs to the figures, so what is high grows at the edges.
import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import type { Field } from "../core/map.ts";
import type { Growth, TerrainLook } from "../story/types.ts";
import { chance, linear, mix, type Rgb, rgbOf } from "./paint.ts";
import { RADIUS, spaceAt } from "./space.ts";

type Kind = {
  readonly geometry: () => BufferGeometry;
  /** On each hex, and on how many of them there are any at all. Missing = on all. */
  readonly many: number;
  readonly share?: number;
  /** How far from the middle, from … to, in parts of the hex. */
  readonly away: readonly [number, number];
  /** Around the hex at about the same distance from each other. Missing = anywhere. */
  readonly around?: boolean;
  /** All about the same way, up to so much apart (in radians). Missing = each another one. */
  readonly along?: number;
  /** How far it may be from standing upright. */
  readonly lean: number;
  readonly size: readonly [number, number];
  /** From the colour of the ground to its lines, and how much that differs. Below 0: to its other colour, or to white. */
  readonly bright: readonly [number, number];
  readonly shadow?: boolean;
};

const KINDS: Readonly<Record<Growth, Kind>> = {
  reeds: {
    geometry: () => tuft(3, 0.36),
    ...{ many: 9, away: [0.42, 0.84], lean: 0.35, size: [0.7, 1.5], bright: [0.05, 0.55] },
  },
  // The same, but only here and there: grass between stones, or old grass on moss
  tufts: {
    geometry: () => tuft(4, 0.3),
    ...{ many: 3, share: 0.45, away: [0.55, 0.86], lean: 0.3, size: [0.6, 1.2], bright: [0.1, 0.5] },
  },
  flowers: {
    geometry: () => new IcosahedronGeometry(0.055, 0).translate(0, 0.2, 0),
    ...{ many: 5, share: 0.4, away: [0.4, 0.84], lean: 0.2, size: [0.8, 1.4], bright: [0, 0] },
  },
  stones: {
    geometry: () => new DodecahedronGeometry(0.11),
    ...{ many: 6, away: [0.48, 0.84], lean: 3, size: [0.6, 1.8], bright: [0.1, 0.5], shadow: true },
  },
  pebbles: {
    geometry: () => new DodecahedronGeometry(0.07).scale(1, 0.6, 1),
    ...{ many: 4, share: 0.5, away: [0.4, 0.86], lean: 0.4, size: [0.6, 1.6], bright: [0.05, 0.45] },
  },
  // Everywhere on the hex and standing straight: nobody shall take it for grass
  barbs: {
    geometry: () => new ConeGeometry(0.085, 0.62, 5).translate(0, 0.27, 0),
    ...{ many: 14, away: [0.12, 0.82], lean: 0.25, size: [0.6, 1.4], bright: [0.65, 0.5], shadow: true },
  },
  // Threads in a tangle, everywhere: this is ground that holds
  branches: {
    geometry: () => new CylinderGeometry(0.014, 0.014, 0.75, 3),
    ...{ many: 16, away: [0.1, 0.82], lean: 3, size: [0.6, 1.4], bright: [0.65, 0.5], shadow: true },
  },
  // Up to the hips of a figure, so that everybody sees why it is slow and gives cover
  bushes: {
    geometry: bush,
    ...{ many: 5, away: [0.62, 0.78], around: true, lean: 0.12, size: [0.75, 1.3], bright: [0, 0.4] },
    shadow: true,
  },
  // Long and flat, and all of them lie as the wind has left them, so that several hexes grow together
  mounds: {
    geometry: () => shaded(ridge(), 0.86),
    ...{ many: 4, away: [0.34, 0.6], around: true, lean: 0, along: 0.5, size: [0.8, 1.25] },
    ...{ bright: [-0.45, -0.25], shadow: true },
  },
};

/** What grows on it if the story does not say: what its texture is about. */
const growthOf = ({ grows, texture }: TerrainLook): readonly Growth[] =>
  grows ?? (texture !== undefined && texture in KINDS ? [texture as Growth] : []);

export function growthOn(
  fields: readonly Field[],
  terrain: Readonly<Record<string, TerrainLook>>,
): InstancedMesh[] {
  return (Object.entries(KINDS) as [Growth, Kind][]).flatMap(([name, kind]) => {
    const places = fields.filter(({ hex, terrain: id }) => {
      const look = terrain[id];
      return look && growthOf(look).includes(name) && chance(hex.q, hex.r, 17) < (kind.share ?? 1);
    });
    return places.length === 0 ? [] : [grown(places, terrain, kind)];
  });
}

const WHITE: Rgb = [255, 255, 255];

function grown(
  places: readonly Field[],
  terrain: Readonly<Record<string, TerrainLook>>,
  { geometry, many, away, around = false, along, lean, size, bright, shadow = false }: Kind,
): InstancedMesh {
  const form = geometry();
  const material = new MeshStandardMaterial({ roughness: 1, vertexColors: form.hasAttribute("color") });
  const mesh = new InstancedMesh(form, material, places.length * many);
  const up = new Vector3(0, 1, 0);
  places.forEach(({ hex, height, terrain: id }, place) => {
    const { fill = "#888888", line = "#444444", other, bloom = [] } = terrain[id] ?? {};
    for (let one = 0; one < many; one++) {
      const luck = (salt: number) => chance(hex.q * 7 + one, hex.r * 13 - one, salt);
      const angle =
        2 * Math.PI * (around ? (one + 0.6 * luck(1)) / many + chance(hex.q, hex.r, 18) : luck(1));
      const distance = RADIUS * (away[0] + (away[1] - away[0]) * luck(2));
      const spot = spaceAt(hex, height);
      spot.add(new Vector3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance));
      const tilt = new Vector3(luck(3) - 0.5, luck(4) - 0.5, luck(5) - 0.5).normalize();
      const turn = new Quaternion()
        .setFromAxisAngle(tilt, lean * luck(6))
        .multiply(
          new Quaternion().setFromAxisAngle(
            up,
            along === undefined ? 2 * Math.PI * luck(9) : 0.4 + along * (luck(9) - 0.5),
          ),
        );
      const big = size[0] + (size[1] - size[0]) * luck(7);
      const scale = new Vector3(big, big * (0.8 + 0.4 * luck(10)), big);
      const index = place * many + one;
      mesh.setMatrixAt(index, new Matrix4().compose(spot, turn, scale));
      const part = bright[0] + bright[1] * luck(8);
      const petal = bloom[Math.floor(luck(11) * bloom.length)];
      // Flowers have the colours that the story gives them, everything else that of its ground
      const ground = mix(
        rgbOf(fill),
        part < 0 ? (other ? rgbOf(other) : WHITE) : rgbOf(line),
        Math.abs(part),
      );
      const [r, g, b] = petal && bright[1] === 0 ? rgbOf(petal) : ground;
      mesh.setColorAt(index, new Color(linear(r), linear(g), linear(b)));
    }
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** A few blades that lean away from each other. */
function tuft(blades: number, high: number): BufferGeometry {
  return joined(
    Array.from({ length: blades }, (_, index) => {
      const angle = (2 * Math.PI * index) / blades;
      const blade = new ConeGeometry(0.032, high * (0.75 + 0.25 * chance(index, blades, 1)), 3);
      return blade
        .translate(0, high / 2 - 0.02, 0)
        .rotateZ(0.32)
        .rotateY(angle)
        .translate(0.04 * Math.cos(angle), 0, -0.04 * Math.sin(angle));
    }),
  );
}

/** Balls of leaves, a big one and others around it, with dents so that no two sides look alike. */
function bush(): BufferGeometry {
  const balls = [
    [0, 0.36, 0, 0.36],
    [0.27, 0.24, 0.08, 0.26],
    [-0.2, 0.26, 0.2, 0.27],
    [-0.08, 0.22, -0.26, 0.25],
    [0.12, 0.6, -0.04, 0.2],
  ] as const;
  return shaded(
    joined(
      balls.map(([x, y, z, radius], ball) => {
        const leaf = new IcosahedronGeometry(radius, 1);
        const at = leaf.getAttribute("position");
        for (let index = 0; index < at.count; index++) {
          const [px, py, pz] = [at.getX(index), at.getY(index), at.getZ(index)];
          // By place and not by corner, or the faces would come apart
          const dent = 0.82 + 0.32 * chance(Math.round(px * 90), Math.round(pz * 90), ball + py);
          at.setXYZ(index, px * dent, py * dent, pz * dent);
        }
        return leaf.translate(x, y, z);
      }),
    ),
  );
}

/** What the wind heaps up: slowly rising on the one side, steep on the other, and running out into the ground at both ends. */
function ridge(): BufferGeometry {
  const geometry = new SphereGeometry(1, 16, 8, 0, 2 * Math.PI, 0, Math.PI / 2);
  const at = geometry.getAttribute("position");
  for (let index = 0; index < at.count; index++) {
    const [x, y, z] = [at.getX(index), at.getY(index), at.getZ(index)];
    // The crest leans to one side, and is highest in the middle
    at.setXYZ(index, x * 1.05, 0.58 * y ** 1.35, z * 0.52 + 0.24 * y);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Darker towards the ground, where less light comes in. */
function shaded(geometry: BufferGeometry, least = 0.55): BufferGeometry {
  geometry.computeBoundingBox();
  const high = geometry.boundingBox?.max.y ?? 1;
  const at = geometry.getAttribute("position");
  const colours = Array.from({ length: at.count }, (_, index) => {
    const light = least + (1 - least) * Math.min(1, Math.max(0, at.getY(index) / high));
    return [light, light, light];
  });
  geometry.setAttribute("color", new Float32BufferAttribute(colours.flat(), 3));
  return geometry;
}

/** One geometry out of several, with flat faces. By hand, because the helper of three.js is a file of its own. */
function joined(parts: readonly BufferGeometry[]): BufferGeometry {
  const places = parts.flatMap((part) => {
    const flat = part.index ? part.toNonIndexed() : part;
    return [...flat.getAttribute("position").array];
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  geometry.computeVertexNormals();
  return geometry;
}
