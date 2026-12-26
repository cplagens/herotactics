// The way to the loudspeaker, one for the whole page: browsers allow only a few. They also allow it only after the first tap
// or key, and phones take it away again after a call.

let context: AudioContext | null | undefined;

/** Null where a browser has none: without sound the game is the same. */
export function audioContext(): AudioContext | null {
  if (context !== undefined) return context;
  try {
    context = new AudioContext({ latencyHint: "interactive" });
  } catch {
    context = null;
    return null;
  }
  const own = context;
  const wake = () => {
    if (own.state !== "running" && !document.hidden) own.resume().catch(() => {});
  };
  for (const name of ["pointerup", "touchend", "click", "keydown"]) {
    window.addEventListener(name, wake, { capture: true, passive: true });
  }
  // A phone in the pocket plays nothing
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) own.suspend().catch(() => {});
    else wake();
  });
  return own;
}

export async function loadAudio(target: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return target.decodeAudioData(await response.arrayBuffer());
}
