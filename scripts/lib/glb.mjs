// Reads what the model kit needs from glTF files (.glb, or .gltf with its files beside it), and from their PNG textures.
// No general loader: only the parts of the format that our sources use.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { inflateSync } from "node:zlib";

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

export function readGltf(file) {
  const bytes = readFileSync(file);
  const beside = (uri) => readFileSync(join(dirname(file), decodeURIComponent(uri)));
  let json;
  let own = null;
  if (bytes.toString("latin1", 0, 4) === "glTF") {
    const length = bytes.readUInt32LE(12);
    json = JSON.parse(bytes.toString("utf8", 20, 20 + length));
    own = bytes.subarray(20 + length + 8);
  } else json = JSON.parse(bytes.toString("utf8"));
  const buffers = (json.buffers ?? []).map(({ uri }) => (uri ? beside(uri) : own));

  const view = (index) => {
    const { buffer, byteOffset = 0, byteLength } = json.bufferViews[index];
    return buffers[buffer].subarray(byteOffset, byteOffset + byteLength);
  };
  /** One list of numbers for each element. */
  const read = (index) => {
    const { bufferView, byteOffset = 0, componentType, count, type, normalized } = json.accessors[index];
    const size = SIZES[type];
    const Type = TYPES[componentType];
    const stride = json.bufferViews[bufferView].byteStride ?? size * Type.BYTES_PER_ELEMENT;
    const source = view(bufferView);
    const most = normalized ? 2 ** (8 * Type.BYTES_PER_ELEMENT) - 1 : 1;
    return Array.from({ length: count }, (_, at) => {
      const start = byteOffset + at * stride;
      const end = start + size * Type.BYTES_PER_ELEMENT;
      const values = new Type(new Uint8Array(source.subarray(start, end)).buffer);
      return Array.from(values, (value) => value / most);
    });
  };
  const image = (index) => {
    const { bufferView, uri } = json.images[index];
    return readPng(uri ? beside(uri) : view(bufferView));
  };
  return { json, read, image };
}

/** 8 bits per channel, not interlaced. */
export function readPng(bytes) {
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const channels = { 2: 3, 6: 4 }[bytes[25]];
  if (bytes[24] !== 8 || !channels || bytes[28] !== 0) throw new Error("This kind of PNG cannot be read");
  const parts = [];
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    if (bytes.toString("latin1", at + 4, at + 8) === "IDAT")
      parts.push(bytes.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const line = width * channels;
  const pixels = new Uint8Array(line * height);
  for (let row = 0; row < height; row++) {
    const filter = raw[row * (line + 1)];
    for (let x = 0; x < line; x++) {
      const left = x >= channels ? pixels[row * line + x - channels] : 0;
      const up = row > 0 ? pixels[(row - 1) * line + x] : 0;
      const corner = row > 0 && x >= channels ? pixels[(row - 1) * line + x - channels] : 0;
      const guess = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter];
      pixels[row * line + x] = raw[row * (line + 1) + 1 + x] + guess;
    }
  }
  /** Colour at a place in texture coordinates, from 0 to 255. */
  return (u, v) => {
    const wrap = (value, size) => Math.min(size - 1, Math.floor((value - Math.floor(value)) * size));
    const at = (wrap(v, height) * width + wrap(u, width)) * channels;
    return [pixels[at], pixels[at + 1], pixels[at + 2]];
  };
}

function paeth(left, up, corner) {
  const guess = left + up - corner;
  const [a, b, c] = [left, up, corner].map((value) => Math.abs(guess - value));
  if (a <= b && a <= c) return left;
  return b <= c ? up : corner;
}

// 4 × 4 matrices as in glTF: column by column
export function matrixOf({ matrix, translation = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1] }) {
  if (matrix) return matrix;
  const [x, y, z, w] = rotation;
  const [a, b, c] = scale;
  return [
    ...[(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0],
    ...[2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0],
    ...[2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0],
    ...[...translation, 1],
  ];
}

export function multiply(a, b) {
  return Array.from({ length: 16 }, (_, at) => {
    const [column, row] = [at >> 2, at & 3];
    return [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + row] * b[column * 4 + k], 0);
  });
}

/** `w`: 1 for places, 0 for directions. */
export function transform(m, [x, y, z], w = 1) {
  return [0, 1, 2].map((row) => m[row] * x + m[4 + row] * y + m[8 + row] * z + m[12 + row] * w);
}
