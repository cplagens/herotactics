// Cuts, mixes and levels short sounds, for scripts/build/sounds.mjs. Samples are Float32Array, mono, -1 to 1.
export const RATE = 44100;
const WINDOW = RATE / 100;
/** How loud the loudest hundredth of a second is afterwards. */
const LEVEL = 0.24;
const PEAK = 0.89;
/** Silence: below this part of the loudest moment. */
const QUIET = { before: 0.1, after: 0.02 };
const FADE = 0.04 * RATE;

export function loudness(samples) {
  let most = 0;
  for (let start = 0; start < samples.length; start += WINDOW) {
    let sum = 0;
    const end = Math.min(samples.length, start + WINDOW);
    for (let i = start; i < end; i++) sum += samples[i] ** 2;
    most = Math.max(most, Math.sqrt(sum / WINDOW));
  }
  return most;
}

/** Without the silence before and after. A blow has to sound when it lands, not a moment later. */
export function trimmed(samples) {
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  if (peak === 0) throw new Error("Nothing but silence");
  const start = samples.findIndex((sample) => Math.abs(sample) > QUIET.before * peak);
  const end = samples.findLastIndex((sample) => Math.abs(sample) > QUIET.after * peak);
  // A few samples more, or it would begin with a crack
  return samples.slice(Math.max(0, start - 60), end + 1);
}

/** Slower and deeper below 1, faster and higher above. */
function stretched(samples, speed) {
  if (speed === 1) return samples;
  return Float32Array.from({ length: Math.floor((samples.length - 1) / speed) }, (_, index) => {
    const at = index * speed;
    const low = Math.floor(at);
    return samples[low] + (samples[low + 1] - samples[low]) * (at - low);
  });
}

/** layers: [{ samples, at = 0 (milliseconds), gain = 1, speed = 1, cut }] */
export function mixed(layers) {
  const parts = layers.map(({ samples, at = 0, gain = 1, speed = 1, cut = Number.POSITIVE_INFINITY }) => {
    const own = stretched(trimmed(samples), speed).slice(
      0,
      Math.min(samples.length / speed, (cut / 1000) * RATE),
    );
    const level = (gain * LEVEL) / loudness(own);
    return { start: Math.round((at / 1000) * RATE), own: own.map((sample) => sample * level) };
  });
  const sound = new Float32Array(Math.max(...parts.map(({ start, own }) => start + own.length)));
  for (const { start, own } of parts) {
    own.forEach((sample, index) => {
      sound[start + index] += sample;
    });
  }
  const level = LEVEL / loudness(sound);
  const fade = Math.min(FADE, sound.length / 2);
  return sound.map((sample, index) => {
    const out = Math.min(1, (sound.length - index) / fade);
    // Bends peaks instead of cutting them off
    return Math.tanh((sample * level * out) / PEAK) * PEAK;
  });
}
