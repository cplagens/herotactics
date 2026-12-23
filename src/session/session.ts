// The only way for `view` and `ui` to reach a game, wherever its rules run (ARCHITECTURE §5.1).
import type { Command, GameEvent, RuleError } from "../core/commands.ts";
import type { FactionId } from "../core/state.ts";
import type { PlayerView } from "../core/visibility.ts";

export type Refusal = RuleError | "notYourTurn";

export type SessionView = {
  /** Through whose eyes this device looks. Changes when several people share it. */
  readonly viewer: FactionId;
  readonly state: PlayerView;
  /** Whose command the game waits for, null when there is nothing to do. */
  readonly active: FactionId | null;
  /** What the viewer can do now, empty while it is someone else's turn. */
  readonly legal: readonly Command[];
};

/**
 * One step of the game: the events and what is true after them. The game does not wait for animations, so
 * whoever plays events queues the updates. A new `viewer` always comes in an update of its own, without events:
 * the place for a handover screen.
 */
export type SessionUpdate = { readonly events: readonly GameEvent[]; readonly view: SessionView };

export type SendResult = { readonly ok: true } | { readonly ok: false; readonly reason: Refusal };

export type Preview =
  | { readonly ok: true; readonly state: PlayerView; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: Refusal };

export type Session = {
  /** The latest state, possibly ahead of what is still being animated. */
  view(): SessionView;
  /** What the command would do, as far as the viewer can know. Changes nothing. */
  preview(command: Command): Preview;
  /** Answers whether the command was accepted. What it did comes as an update, before the answer. */
  send(command: Command): Promise<SendResult>;
  /** Returns the function that ends the subscription. */
  subscribe(listener: (update: SessionUpdate) => void): () => void;
  /** Call once everyone has subscribed: only then do others begin to play. */
  start(): void;
  /** No more updates after this. */
  close(): void;
};
