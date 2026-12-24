// The model kit of a story: parts of figures on one skeleton, their movements, and things. For `npm run models`.
// The file: length of the header (4 bytes), header as JSON, then the lists of numbers it points to. Read by
// src/view3d/kit.ts.
import { matrixOf, multiply, transform } from "./glb.mjs";

const FRAMES_PER_SECOND = 20;
/** Bones that only help to animate in Blender. */
const HELPER = /IK|control/;

/** Adds all parts of a character that are not there yet, and the wanted clips. */
export function readCharacter(kit, gltf, clips) {
  const { json, read } = gltf;
  const { nodes } = json;
  const [skin] = json.skins;
  const parentOf = new Map(
    nodes.flatMap(({ children = [] }, index) => children.map((child) => [child, index])),
  );
  const inverse = read(skin.inverseBindMatrices);
  const joints = skin.joints.filter((joint) => !HELPER.test(nodes[joint].name));
  if (kit.bones.length === 0) {
    const rests = new Map();
    for (const joint of joints) {
      const { name, translation = [0, 0, 0], rotation = [0, 0, 0, 1] } = nodes[joint];
      const parent = joints.indexOf(parentOf.get(joint));
      const local = matrixOf({ translation, rotation });
      rests.set(joint, parent < 0 ? local : multiply(rests.get(joints[parent]), local));
      kit.bones.push({
        ...{ name, parent, at: translation, turn: rotation, world: rests.get(joint) },
        inverse: inverse[skin.joints.indexOf(joint)],
      });
    }
  }
  const boneOf = (node) => kit.bones.findIndex(({ name }) => name === nodes[node].name);
  nodes.forEach((node, index) => {
    if (node.mesh === undefined || kit.parts.has(node.name)) return;
    const parent = parentOf.get(index);
    if (node.skin !== undefined) {
      const bones = skin.joints.map((joint) => boneOf(joint));
      kit.parts.set(node.name, meshOf(gltf, node.mesh, { bones }));
      return;
    }
    kit.parts.set(node.name, held(gltf, node.mesh, kit, nodes[parent].name, matrixOf(node)));
  });

  for (const { name, channels, samplers } of json.animations) {
    if (!clips.includes(name) || kit.clips.has(name)) continue;
    const tracks = channels.flatMap(({ sampler, target }) => {
      const bone = boneOf(target.node);
      if (bone < 0 || target.path === "scale") return [];
      // Only the hips and the root ever move away from their joint
      if (target.path === "translation" && !/^(?:root|hips)$/.test(kit.bones[bone].name)) return [];
      const { input, output } = samplers[sampler];
      return [{ bone, path: target.path, times: read(input).flat(), values: read(output) }];
    });
    const seconds = Math.max(...tracks.flatMap(({ times }) => times.at(-1)));
    const frames = Math.max(2, Math.round(seconds * FRAMES_PER_SECOND) + 1);
    const turns = [];
    const shifts = [];
    for (let frame = 0; frame < frames; frame++) {
      const time = (seconds * frame) / (frames - 1);
      const poseOf = (bone, path, rest) => {
        const track = tracks.find((entry) => entry.bone === bone && entry.path === path);
        return track ? sample(track, time) : rest;
      };
      kit.bones.forEach(({ turn }, bone) => void turns.push(...poseOf(bone, "rotation", turn)));
      for (const bone of [0, 1]) shifts.push(...poseOf(bone, "translation", kit.bones[bone].at));
    }
    kit.clips.set(name, { seconds, frames, turns, shifts });
  }
}

/** A mesh of its own. With a bone it hangs on that like the weapons of the characters. */
export function readThing(gltf, kit, bone) {
  const { nodes, scenes } = gltf.json;
  const meshes = [];
  const visit = (index, before) => {
    const node = nodes[index];
    const place = before ? multiply(before, matrixOf(node)) : matrixOf(node);
    if (node.mesh !== undefined) {
      meshes.push(bone ? held(gltf, node.mesh, kit, bone, place) : meshOf(gltf, node.mesh, { place }));
    }
    for (const child of node.children ?? []) visit(child, place);
  };
  for (const index of scenes[0].nodes) visit(index, null);
  return meshes.reduce(joined);
}

function held(gltf, mesh, kit, name, local) {
  const bone = kit.bones.findIndex((entry) => entry.name === name);
  return meshOf(gltf, mesh, { place: multiply(kit.bones[bone].world, local), bone });
}

// Only one of `bones` (what each joint of the skin is here) and `bone` (all of it hangs on this one)
function meshOf({ json, read, image }, mesh, { place, bones, bone }) {
  const all = { places: [], normals: [], colours: [], joints: [], weights: [], corners: [] };
  for (const { attributes, indices, material } of json.meshes[mesh].primitives) {
    const { pbrMetallicRoughness: surface = {}, emissiveFactor } = json.materials[material];
    const texture = surface.baseColorTexture;
    const colourAt = texture && image(json.textures[texture.index].source);
    const plain = (emissiveFactor ?? surface.baseColorFactor ?? [1, 1, 1]).slice(0, 3).map((c) => toSrgb(c));
    const start = all.places.length;
    const uvs = read(attributes.TEXCOORD_0);
    const normals = read(attributes.NORMAL);
    const joints = attributes.JOINTS_0 === undefined ? null : read(attributes.JOINTS_0);
    const weights = joints && read(attributes.WEIGHTS_0);
    read(attributes.POSITION).forEach((spot, index) => {
      all.places.push(place ? transform(place, spot) : spot);
      all.normals.push(unit(place ? transform(place, normals[index], 0) : normals[index]));
      all.colours.push(colourAt ? colourAt(...uvs[index]) : plain);
      all.joints.push(
        joints && bones ? joints[index].map((joint) => Math.max(0, bones[joint])) : [bone ?? 0, 0, 0, 0],
      );
      all.weights.push(weights && bones ? weights[index] : [1, 0, 0, 0]);
    });
    all.corners.push(...read(indices).map(([corner]) => corner + start));
  }
  return all;
}

function joined(a, b) {
  const corners = [...a.corners, ...b.corners.map((corner) => corner + a.places.length)];
  const lists = ["places", "normals", "colours", "joints", "weights"];
  return { ...Object.fromEntries(lists.map((list) => [list, [...a[list], ...b[list]]])), corners };
}

const unit = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map((value) => value / length);
};
const toSrgb = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));

function sample({ path, times, values }, time) {
  const next = times.findIndex((other) => other >= time);
  if (next <= 0) return next === 0 ? values[0] : values.at(-1);
  const [from, to] = [values[next - 1], values[next]];
  const part = (time - times[next - 1]) / (times[next] - times[next - 1]);
  // The short way round. The keys lie so close together that no slerp is needed
  const near =
    path === "rotation" && from.reduce((sum, value, index) => sum + value * to[index], 0) < 0 ? -1 : 1;
  const mixed = from.map((value, index) => value + (near * to[index] - value) * part);
  return path === "rotation" ? unit(mixed) : mixed;
}

/** The kit as one file. */
export function packKit({ bones, parts, clips, things }) {
  const lists = [];
  let size = 0;
  const add = (list) => {
    const bytes = Buffer.from(list.buffer, list.byteOffset, list.byteLength);
    const at = size;
    lists.push(bytes, Buffer.alloc(-bytes.length & 3));
    size += bytes.length + (-bytes.length & 3);
    return at;
  };
  const mesh = (part, skinned) => {
    const flat = part.places.flat();
    // Steps so small that nobody sees them: 1/32000 of the size
    const reach = Math.max(...flat.map(Math.abs));
    return {
      ...{ count: part.places.length, corners: part.corners.length, reach },
      places: add(Int16Array.from(flat, (value) => Math.round((value / reach) * 32767))),
      normals: add(Int8Array.from(part.normals.flat(), (value) => Math.round(value * 127))),
      colours: add(Uint8Array.from(part.colours.flat())),
      ...(skinned && {
        joints: add(Uint8Array.from(part.joints.flat())),
        weights: add(Uint8Array.from(part.weights.flat(), (value) => Math.round(value * 255))),
      }),
      index: add(Uint16Array.from(part.corners)),
    };
  };
  const header = {
    bones: bones.map(({ name, parent, at, turn, inverse }) => ({ name, parent, at, turn, inverse })),
    parts: Object.fromEntries([...parts].map(([name, part]) => [name, mesh(part, true)])),
    things: Object.fromEntries([...things].map(([name, part]) => [name, mesh(part, false)])),
    clips: Object.fromEntries(
      [...clips].map(([name, { seconds, frames, turns, shifts }]) => [
        name,
        {
          ...{ seconds, frames },
          turns: add(Int16Array.from(turns, (value) => Math.round(value * 32767))),
          shifts: add(Float32Array.from(shifts)),
        },
      ]),
    ),
  };
  const text = Buffer.from(JSON.stringify(header));
  const padded = Buffer.concat([text, Buffer.alloc(-text.length & 3, " ")]);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(padded.length);
  return Buffer.concat([length, padded, ...lists]);
}

/** The most frequent colours of a part, similar ones taken together, with their share in percent. */
export function mainColours({ colours }) {
  const groups = [];
  for (const colour of colours) {
    const known = groups.find(({ sum, count }) =>
      sum.every((value, at) => Math.abs(value / count - colour[at]) < 28),
    );
    if (!known) groups.push({ sum: [...colour], count: 1 });
    else {
      known.count++;
      known.sum = known.sum.map((value, at) => value + colour[at]);
    }
  }
  return groups
    .sort((a, b) => b.count - a.count)
    .slice(0, 7)
    .map(({ sum, count }) => {
      const hex = sum
        .map((value) =>
          Math.round(value / count)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
      return `#${hex}:${Math.round((100 * count) / colours.length)}`;
    });
}
