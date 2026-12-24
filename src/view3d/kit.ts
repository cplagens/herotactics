// The model kit of a story as lists of numbers, as `npm run models` has packed it (scripts/lib/kit.mjs).

export type KitMesh = {
  readonly places: Float32Array;
  readonly normals: Float32Array;
  /** As on the screen, 0 to 255. */
  readonly colours: Uint8Array;
  /** Four bones for each corner and how much each of them counts. Things have none. */
  readonly joints: Uint8Array | null;
  readonly weights: Float32Array | null;
  readonly index: Uint16Array;
};
export type KitBone = {
  readonly name: string;
  readonly parent: number;
  readonly at: readonly [number, number, number];
  readonly turn: readonly [number, number, number, number];
  /** From the ground to the bone at rest, column by column. */
  readonly inverse: readonly number[];
};
export type KitClip = {
  readonly seconds: number;
  readonly frames: number;
  /** Four numbers for each bone in each frame. */
  readonly turns: Float32Array;
  /** Where root and hips are: three numbers for both in each frame. */
  readonly shifts: Float32Array;
};
export type Kit = {
  readonly bones: readonly KitBone[];
  readonly parts: ReadonlyMap<string, KitMesh>;
  readonly things: ReadonlyMap<string, KitMesh>;
  readonly clips: ReadonlyMap<string, KitClip>;
};

type MeshHead = Record<"count" | "corners" | "reach" | "places" | "normals" | "colours" | "index", number> & {
  readonly joints?: number;
  readonly weights?: number;
};
type Head = {
  readonly bones: readonly KitBone[];
  readonly parts: Readonly<Record<string, MeshHead>>;
  readonly things: Readonly<Record<string, MeshHead>>;
  readonly clips: Readonly<Record<string, Record<"seconds" | "frames" | "turns" | "shifts", number>>>;
};

export function readKit(file: ArrayBuffer): Kit {
  const length = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length))) as Head;
  const start = 4 + length;
  const scaled = (list: ArrayLike<number>, by: number) => Float32Array.from(list, (value) => value * by);

  const mesh = (one: MeshHead): KitMesh => {
    const { count, corners, reach, joints, weights } = one;
    return {
      places: scaled(new Int16Array(file, start + one.places, count * 3), reach / 32767),
      normals: scaled(new Int8Array(file, start + one.normals, count * 3), 1 / 127),
      colours: new Uint8Array(file, start + one.colours, count * 3),
      joints: joints === undefined ? null : new Uint8Array(file, start + joints, count * 4),
      weights:
        weights === undefined ? null : scaled(new Uint8Array(file, start + weights, count * 4), 1 / 255),
      index: new Uint16Array(file, start + one.index, corners),
    };
  };
  const all = <From, To>(record: Readonly<Record<string, From>>, read: (one: From) => To) =>
    new Map(Object.entries(record).map(([name, one]) => [name, read(one)]));
  return {
    bones: head.bones,
    parts: all(head.parts, mesh),
    things: all(head.things, mesh),
    clips: all(head.clips, ({ seconds, frames, turns, shifts }) => ({
      seconds,
      frames,
      turns: scaled(new Int16Array(file, start + turns, frames * head.bones.length * 4), 1 / 32767),
      shifts: new Float32Array(file, start + shifts, frames * 6),
    })),
  };
}
