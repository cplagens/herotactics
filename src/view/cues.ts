// What can be heard in a beat, and when. Knows no device: the sounds themselves belong to the story, playing them to
// platform/sound.ts.
import type { SoundCue } from "../story/sound.ts";
import type { Beat } from "./beats.ts";
import { CHAIN, momentsOf } from "./moments.ts";

export type Cue = {
  readonly cue: SoundCue;
  /** Whose sound it is, if the story knows a special one. */
  readonly unit: string | null;
  /** From 0 to 1, as the time of the beat. */
  readonly at: number;
};

/** More of the same at once is only noise. */
const MOST = 3;

export function cuesOf(beat: Beat): Cue[] {
  const cues: Cue[] = [];
  for (const { cue, at, unit } of momentsOf(beat)) {
    if (cue === "fly") continue;
    const same = cues.filter((other) => other.cue === cue);
    if (cue !== "step" && same.length >= MOST) continue;
    // Exactly together two sounds are only a louder one
    const last = same.at(-1);
    const free = cue !== "step" && last && at <= last.at ? last.at + CHAIN : at;
    cues.push({ cue, at: Math.min(1, free), unit });
  }
  return cues.sort((a, b) => a.at - b.at);
}
