// Plays short sounds.
import { audioContext, loadAudio } from "./audio.ts";

export type Mixer = {
  /** Loads it, so that it is there when it is needed. */
  readonly prepare: (url: string) => void;
  /** `delay` in milliseconds, `loud` 1 = as it is. Silent if it is not loaded yet: late is worse than never. */
  readonly play: (url: string, how: { readonly delay: number; readonly loud: number }) => void;
  /** 1 = as it is. Also for what is heard now. */
  readonly setVolume: (part: number) => void;
  /** Drops what has not begun yet. */
  readonly hush: () => void;
};

/** So that steps and blows do not sound like a machine. */
const DETUNE = 0.07;
const VOLUME = 0.7;
/** More than this at once is only noise, and costs a phone a lot. */
const MOST = 16;

type Playing = { readonly source: AudioBufferSourceNode; readonly begins: number };

export function createMixer(): Mixer {
  const context = audioContext();
  let out: GainNode | null = null;
  const loaded = new Map<string, AudioBuffer>();
  const asked = new Set<string>();
  const playing = new Set<Playing>();

  if (context) {
    const volume = new GainNode(context, { gain: VOLUME });
    // A row of barrels must not distort
    const limiter = new DynamicsCompressorNode(context, { threshold: -12, ratio: 8, attack: 0.002 });
    volume.connect(limiter).connect(context.destination);
    out = volume;
  }

  return {
    prepare(url) {
      if (!context || asked.has(url)) return;
      asked.add(url);
      loadAudio(context, url)
        .then((buffer) => loaded.set(url, buffer))
        // Another try with the next battle
        .catch(() => asked.delete(url));
    },
    play(url, { delay, loud }) {
      const buffer = loaded.get(url);
      if (!context || !out || !buffer || context.state !== "running" || playing.size >= MOST) return;
      const source = new AudioBufferSourceNode(context, {
        buffer,
        playbackRate: 1 + (Math.random() * 2 - 1) * DETUNE,
      });
      const begins = context.currentTime + delay / 1000;
      const one = { source, begins };
      source.connect(new GainNode(context, { gain: loud })).connect(out);
      source.addEventListener("ended", () => playing.delete(one));
      playing.add(one);
      source.start(begins);
    },
    setVolume(part) {
      if (out) out.gain.value = VOLUME * part;
    },
    hush() {
      const now = context?.currentTime ?? 0;
      for (const { source, begins } of playing) if (begins > now) source.stop();
    },
  };
}
