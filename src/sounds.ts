// The sounds of a story, if it has any. Belongs to the entry point: the story says what sounds how, view/cues.ts when, and
// platform/sound.ts plays it.

import { readSetting, writeSetting } from "./platform/settings.ts";
import { createMixer, type Mixer } from "./platform/sound.ts";
import type { SoundCue, SoundDef } from "./story/sound.ts";
import type { StoryPack } from "./story/types.ts";
import { type Beat, passedAt } from "./view/beats.ts";
import { cuesOf } from "./view/cues.ts";

export type Sounds = {
  readonly on: () => boolean;
  readonly turn: (on: boolean) => void;
  /** What is heard in a beat, played at this speed. */
  readonly beat: (beat: Beat, speed: number) => void;
  readonly play: (cue: SoundCue) => void;
  /** What was still to come is left out. */
  readonly hush: () => void;
};

/** One for the whole page: browsers allow only a few. */
let mixer: Mixer | null = null;
const folders = new Map<string, string>();

/** `path`: folder of the story below stories/. */
export function knowSounds(story: StoryPack, path: string): void {
  folders.set(story.id, path);
}

/** Null if the story is silent. */
export function openSounds(story: StoryPack): Sounds | null {
  const { sounds } = story.look;
  const path = folders.get(story.id);
  if (!sounds || path === undefined) return null;
  mixer ??= createMixer();
  const { play, prepare, hush } = mixer;
  const urlOf = (file: string) => `./stories/${path}/look/${file}`;
  const all = [sounds.cues, ...Object.values(sounds.units ?? {})].flatMap((defs) => Object.values(defs));
  let on = readSetting("sound") !== "0";
  const load = () => {
    for (const { files } of all) for (const file of files) prepare(urlOf(file));
  };
  if (on) load();

  const last = new Map<SoundDef, string>();
  const sound = (cue: SoundCue, unit: string | null, delay: number) => {
    const def = (unit !== null && sounds.units?.[unit]?.[cue]) || sounds.cues[cue];
    if (!on || !def) return;
    // Never the same twice in a row, if there is a choice
    const others = def.files.filter((file) => def.files.length === 1 || file !== last.get(def));
    const file = others[Math.floor(Math.random() * others.length)];
    if (file === undefined) return;
    last.set(def, file);
    play(urlOf(file), { delay, loud: (def.loud ?? 100) / 100 });
  };
  return {
    on: () => on,
    turn(next) {
      on = next;
      writeSetting("sound", on ? "1" : "0");
      if (on) load();
      else hush();
    },
    beat(beat, speed) {
      for (const { cue, unit, at } of cuesOf(beat)) sound(cue, unit, passedAt(beat, at) / speed);
    },
    play: (cue) => sound(cue, null, 0),
    hush,
  };
}
