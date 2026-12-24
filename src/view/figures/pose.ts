// Where the bones of a figure are at one moment of a clip.
import type { ClipDef, ClipName, FigureDef, Key, Vec } from "../../story/figure.ts";

/** Three columns: where forward, right and up of the bone point to. */
export type Bone = { readonly at: Vec; readonly axes: readonly [Vec, Vec, Vec] };

export type Moment = { readonly clip: ClipName; readonly time: number };

export const GROUND: Bone = {
  at: [0, 0, 0],
  axes: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
};
const NONE: Vec = [0, 0, 0];
const FULL: Vec = [1, 1, 1];
const REPEATS: readonly ClipName[] = ["idle", "move", "win", "lose"];

export function clipOf(figure: FigureDef, name: ClipName): ClipDef | undefined {
  const { clips } = figure;
  return clips[name] ?? (name === "shoot" || name === "cast" || name === "kick" ? clips.strike : undefined);
}

/** `weapon`: how big the weapon is, 1 = as it was designed. */
export function poseOf(
  figure: FigureDef,
  { clip: name, time }: Moment,
  weapon = 1,
): ReadonlyMap<string, Bone> {
  const clip = clipOf(figure, name);
  const repeats = REPEATS.includes(name);
  const now = repeats ? time - Math.floor(time) : Math.min(1, Math.max(0, time));
  const bones = new Map<string, Bone>();
  const place = (id: string): Bone => {
    const known = bones.get(id);
    if (known) return known;
    const def = figure.bones[id];
    if (!def) throw new Error(`The figure has no bone ${id}`);
    const parent = def.parent === undefined ? GROUND : place(def.parent);
    const track = clip?.tracks[id] ?? [];
    const turn = add(def.turn ?? NONE, sample(track, "turn", NONE, now));
    const [f, s, u] = turned(turn);
    const grown = figure.weapon?.includes(id) ? weapon : 1;
    const [x, y, z] = scaled(sample(track, "scale", FULL, now), grown);
    const bone: Bone = {
      at: placed(parent, add(def.at, sample(track, "shift", NONE, now))),
      axes: [scaled(along(parent, f), x), scaled(along(parent, s), y), scaled(along(parent, u), z)],
    };
    bones.set(id, bone);
    return bone;
  };
  for (const id of Object.keys(figure.bones)) place(id);
  return bones;
}

function sample(track: readonly Key[], what: "turn" | "shift" | "scale", rest: Vec, time: number): Vec {
  let before: Key | undefined;
  let after: Key | undefined;
  for (const key of track) {
    if (!key[what]) continue;
    if (key.time <= time) before = key;
    else after ??= key;
  }
  const [from, to] = [before?.[what] ?? after?.[what] ?? rest, after?.[what] ?? before?.[what] ?? rest];
  if (!before || !after) return from;
  const part = (time - before.time) / (after.time - before.time);
  const soft = part * part * (3 - 2 * part);
  const mix = (index: 0 | 1 | 2) => from[index] + (to[index] - from[index]) * soft;
  return [mix(0), mix(1), mix(2)];
}

/** The axes after leaning right, then bowing forward, then turning right. */
function turned([lean, bow, turn]: Vec): readonly [Vec, Vec, Vec] {
  const step = ([f, s, u]: Vec): Vec => {
    const [s1, u1] = rotated(s, u, lean);
    const [f2, u2] = rotated(f, u1, bow);
    const [s3, f3] = rotated(s1, f2, turn);
    return [f3 === 0 ? 0 : f3, s3, u2];
  };
  return [step([1, 0, 0]), step([0, 1, 0]), step([0, 0, 1])];
}

/** Turns the second axis towards the first. */
function rotated(a: number, b: number, degrees: number): [number, number] {
  const angle = (degrees * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return [a * cos + b * sin, b * cos - a * sin];
}

export function add(a: Vec, b: Vec): Vec {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scaled([x, y, z]: Vec, by: number): Vec {
  return [x * by, y * by, z * by];
}

/** A direction of the bone, as seen from the ground. */
export function along({ axes: [f, s, u] }: Bone, [x, y, z]: Vec): Vec {
  return [f[0] * x + s[0] * y + u[0] * z, f[1] * x + s[1] * y + u[1] * z, f[2] * x + s[2] * y + u[2] * z];
}

/** A place on the bone, as seen from the ground. */
export function placed(bone: Bone, place: Vec): Vec {
  return add(bone.at, along(bone, place));
}
