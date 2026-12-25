// Plays short sounds. Browsers allow that only after the first tap or key, and phones take it away again after a call.

export type Mixer = {
  /** Loads it, so that it is there when it is needed. */
  readonly prepare: (url: string) => void;
  /** `delay` in milliseconds, `loud` 1 = as it is. Silent if it is not loaded yet: late is worse than never. */
  readonly play: (url: string, how: { readonly delay: number; readonly loud: number }) => void;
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
  let context: AudioContext | null = null;
  let out: AudioNode | null = null;
  const loaded = new Map<string, AudioBuffer>();
  const asked = new Set<string>();
  const playing = new Set<Playing>();

  try {
    context = new AudioContext({ latencyHint: "interactive" });
    const volume = new GainNode(context, { gain: VOLUME });
    // A row of barrels must not distort
    const limiter = new DynamicsCompressorNode(context, { threshold: -12, ratio: 8, attack: 0.002 });
    volume.connect(limiter).connect(context.destination);
    out = volume;
  } catch {
    // Without sound the game is the same
  }

  const wake = () => {
    if (context && context.state !== "running" && !document.hidden) context.resume().catch(() => {});
  };
  for (const name of ["pointerup", "touchend", "click", "keydown"]) {
    window.addEventListener(name, wake, { capture: true, passive: true });
  }
  // A phone in the pocket plays nothing
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) context?.suspend().catch(() => {});
    else wake();
  });

  return {
    prepare(url) {
      if (!context || asked.has(url)) return;
      asked.add(url);
      const target = context;
      fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(`${url}: ${response.status}`);
          return response.arrayBuffer();
        })
        .then((bytes) => target.decodeAudioData(bytes))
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
    hush() {
      const now = context?.currentTime ?? 0;
      for (const { source, begins } of playing) if (begins > now) source.stop();
    },
  };
}
