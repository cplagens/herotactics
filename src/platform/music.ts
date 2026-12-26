// Plays pieces of music one after the other. What to play, and when, is up to the caller.
import { audioContext, loadAudio } from "./audio.ts";

export type Piece = { readonly url: string; readonly loud: number };
/** Begins a piece as soon as it is loaded. `onEnd`: it has come to its end, or cannot be played (`failed`). */
export type Player = (piece: Piece, onEnd: (failed: boolean) => void) => { readonly stop: () => void };

export type Jukebox = {
  /** All of them in turn, again and again. The same as before just goes on, none fades out. */
  readonly play: (pieces: readonly Piece[]) => void;
};

/** Below the sounds: those tell what happens. */
const VOLUME = 0.45;
/** Seconds. */
const FADE = 1.2;
const REST = 2.5;

export function createJukebox(player: Player): Jukebox {
  let now: { readonly key: string; stop: () => void } | null = null;
  return {
    play(pieces) {
      const key = pieces.map(({ url }) => url).join("\n");
      if (key === (now?.key ?? "")) return;
      now?.stop();
      now = null;
      if (pieces.length === 0) return;
      const mine = { key, stop: () => {} };
      now = mine;
      let failures = 0;
      const begin = (index: number) => {
        const piece = pieces[index % pieces.length];
        if (!piece) return;
        mine.stop = player(piece, (failed) => {
          if (now !== mine) return;
          failures = failed ? failures + 1 : 0;
          // Nothing can be loaded: silent, instead of asking again and again
          if (failures < pieces.length) begin(index + 1);
          else now = null;
        }).stop;
      };
      begin(0);
    },
  };
}

let part = 1;
let master: GainNode | null = null;

/** 1 = as it is. Also for the piece that is heard now. */
export function setMusicVolume(next: number): void {
  part = next;
  if (master) master.gain.value = part;
}

/** Only the piece that is heard is in memory: unpacked, one takes about 25 MB. */
export const webPlayer: Player = ({ url, loud }, onEnd) => {
  const context = audioContext();
  let stopped = false;
  let fade = () => {};
  const begin = async () => {
    if (!context) throw new Error("No sound here");
    const buffer = await loadAudio(context, url);
    if (stopped) return;
    const source = new AudioBufferSourceNode(context, { buffer });
    const volume = new GainNode(context, { gain: VOLUME * loud });
    if (!master) {
      master = new GainNode(context, { gain: part });
      master.connect(context.destination);
    }
    source.connect(volume).connect(master);
    source.addEventListener("ended", () => {
      volume.disconnect();
      // Each has an ending of its own, which needs a moment of silence after it
      if (!stopped) setTimeout(() => stopped || onEnd(false), REST * 1000);
    });
    source.start();
    fade = () => {
      const { currentTime } = context;
      volume.gain.setValueAtTime(volume.gain.value, currentTime);
      volume.gain.linearRampToValueAtTime(0, currentTime + FADE);
      source.stop(currentTime + FADE);
    };
  };
  begin().catch((error: unknown) => {
    console.warn(error);
    if (!stopped) onEnd(true);
  });
  return {
    stop() {
      stopped = true;
      fade();
    },
  };
};
