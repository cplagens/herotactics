// Plays the steps of a game one after another. The game is often further ahead (ARCHITECTURE §5.1): updates wait
// here, and what is on the screen follows only once they have been played. Knows no clock and no Phaser.
import { type BattleEvent, battleEvents } from "../core/commands.ts";
import type { SessionUpdate } from "../session/session.ts";
import { type Beat, beatsOf, type Frame, frameOf, lengthOf, timeAt } from "./beats.ts";

/** 0: no animation. */
export type Speed = 0 | 0.5 | 1 | 2;

export type DirectorOptions = {
  readonly speed: Speed;
  /** A beat begins: time to tell its events. */
  readonly onEvents: (events: readonly BattleEvent[]) => void;
  readonly onFrame: (frame: Frame) => void;
  /** A beat that is really played, not left out. */
  readonly onBeat?: (beat: Beat, speed: Speed) => void;
  /** Everything about this update has been shown, its view is now what the player sees. */
  readonly onShown: (update: SessionUpdate) => void;
};

export type Director = {
  /** Whether something is still to be played. */
  readonly playing: () => boolean;
  readonly add: (update: SessionUpdate) => void;
  /** Call with the milliseconds since the last call. */
  readonly tick: (passed: number) => void;
  /** Leaves out all animation still to come, but no event and no view. */
  readonly skip: () => void;
  readonly setSpeed: (speed: Speed) => void;
};

/** After a pause of the browser, such as in a hidden tab, nothing should jump. */
const LONGEST_TICK = 100;

export function createDirector(start: SessionUpdate["view"], options: DirectorOptions): Director {
  const { onEvents, onFrame, onShown } = options;
  const waiting: SessionUpdate[] = [];
  let { speed } = options;
  let shown = start;
  let current: { readonly update: SessionUpdate; readonly beats: Beat[] } | null = null;
  let beat: Beat | null = null;
  let time = 0;
  let advancing = false;

  /** Goes on to the next beat that has something to see. With `hurry` there is none. */
  const advance = (hurry: boolean) => {
    // A listener may add an update: the loop already running takes care of it
    if (advancing) return;
    advancing = true;
    try {
      beat = null;
      while (!beat) {
        if (!current) {
          const update = waiting.shift();
          if (!update) return;
          const { battle } = shown.state;
          current = { update, beats: battle ? beatsOf(battle, battleEvents(update.events)) : [] };
        }
        const next = current.beats.shift();
        if (!next) {
          const { update } = current;
          current = null;
          shown = update.view;
          onShown(update);
          continue;
        }
        onEvents(next.events);
        if (hurry || speed === 0 || next.duration === 0) continue;
        beat = next;
        time = 0;
        options.onBeat?.(next, speed);
        onFrame(frameOf(next, 0));
      }
    } finally {
      advancing = false;
    }
  };

  return {
    playing: () => current !== null || waiting.length > 0,
    add(update) {
      waiting.push(update);
      if (!beat) advance(false);
    },
    tick(passed) {
      if (!beat) return;
      time += Math.min(passed, LONGEST_TICK) * speed;
      if (time < lengthOf(beat)) onFrame(frameOf(beat, timeAt(beat, time)));
      else advance(false);
    },
    skip: () => advance(true),
    setSpeed(next) {
      speed = next;
      if (speed === 0) advance(true);
    },
  };
}
