// The only way for `view` and `ui` to reach a game, wherever its rules run (ARCHITECTURE §5.1).
import type { Foreseen } from "../core/battle/foresee.ts";
import type { BattleCommand, Command, GameEvent, RuleError } from "../core/commands.ts";
import type { FactionId } from "../core/state.ts";
import type { PlayerView } from "../core/visibility.ts";
import type { Attitude } from "../core/world/attitude.ts";

export type Refusal = RuleError | "notYourTurn";

export type SessionView = {
  /** Through whose eyes this device looks. Changes when several people share it. */
  readonly viewer: FactionId;
  readonly state: PlayerView;
  /** Whose command the game waits for, null when there is nothing to do. */
  readonly active: FactionId | null;
  /** What the viewer can do now, empty while it is someone else's turn. */
  readonly legal: readonly Command[];
  /** What the AI factions think of the viewer, by their id. Empty in a battle without a world. */
  readonly attitudes: Readonly<Record<FactionId, Attitude>>;
  /** The AI ends the turn for the viewer, who can only watch. */
  readonly standIn: boolean;
  /** Whether the viewer can take back their last command. */
  readonly canUndo: boolean;
};

/**
 * One step of the game: the events and what is true after them. The game does not wait for animations, so
 * whoever plays events queues the updates. A new `viewer` always comes in an update of its own, without events:
 * the place for a handover screen.
 */
export type SessionUpdate = {
  readonly events: readonly GameEvent[];
  readonly view: SessionView;
  /** Only with a new `viewer`: what they would have seen since they last had the device, in order. */
  readonly missed?: readonly GameEvent[];
  /** The last command was taken back: the view is the one before it, and there are no events. */
  readonly undone?: true;
};

export type SendResult = { readonly ok: true } | { readonly ok: false; readonly reason: Refusal };

export type Preview =
  | { readonly ok: true; readonly state: PlayerView; readonly events: readonly Foreseen[] }
  | { readonly ok: false; readonly reason: Refusal };

export type Session = {
  /** The latest state, possibly ahead of what is still being animated. */
  view(): SessionView;
  /** What a command in a battle would do, as far as the viewer can know: luck gives spans. Changes nothing. */
  preview(command: BattleCommand): Preview;
  /** Answers whether the command was accepted. What it did comes as an update, before the answer. */
  send(command: Command): Promise<SendResult>;
  /** Takes back the last command, as long as `canUndo`. Answers whether it did; the update comes before that. */
  undo(): Promise<boolean>;
  /**
   * The AI plays the battle to its end for everyone, at the level of battles among AIs (GAME_DESIGN §6). Comes as a
   * single update without events, once it is decided. False: there is none to play.
   */
  quick(): Promise<boolean>;
  /**
   * The AI plays the rest of the viewer's turn on the world map: nothing that cannot be undone tomorrow, so no battles
   * and no treaties. Its steps come as updates like any others. False: it is not their turn, or a battle comes first.
   */
  finishTurn(): Promise<boolean>;
  /** Returns the function that ends the subscription. */
  subscribe(listener: (update: SessionUpdate) => void): () => void;
  /** Call once everyone has subscribed: only then do others begin to play. */
  start(): void;
  /** No more updates after this. */
  close(): void;
};
