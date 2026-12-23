// A game whose rules run in this browser: one person, or several in turn on the same device (ARCHITECTURE §5.1).
import { activeFaction, apply, legalCommands, revealsNothing } from "../core/apply.ts";
import { foresee } from "../core/battle/foresee.ts";
import { type Command, type GameEvent, isWorldCommand } from "../core/commands.ts";
import type { Rules } from "../core/rules.ts";
import type { FactionId, GameState } from "../core/state.ts";
import { eventsFor, type PlayerView, viewFor } from "../core/visibility.ts";
import type { Session, SessionUpdate, SessionView } from "./session.ts";

/** Picks the next command for a faction no human plays. Asynchronous, because it may think in a worker. */
export type ChooseCommand = (view: PlayerView, faction: FactionId) => Promise<Command>;

export type LocalGame = {
  readonly rules: Rules;
  readonly state: GameState;
  readonly ai: ChooseCommand;
  /** The AI failed or broke the rules. The game stands still then, so this must reach the player. */
  readonly onError: (error: unknown) => void;
  /** Everything that happens, unseen by any player: for saves. Null: the last command was taken back. */
  readonly onStep?: (state: GameState, command: Command | null) => void;
};

export function localSession({ rules, state: initial, ai, onError, onStep }: LocalGame): Session {
  const listeners = new Set<(update: SessionUpdate) => void>();
  let state = initial;
  let viewer = firstViewer(initial);
  /** The state before the last command, if its player may still take it back. */
  let before: GameState | null = null;
  let started = false;
  let closed = false;

  // Factions without an entry, such as neutral guards, are played by the AI
  const isHuman = (faction: FactionId) => state.controllers[faction] === "human";

  const view = (): SessionView => {
    const seen = viewFor(rules, state, viewer);
    const legal = isHuman(viewer) ? legalCommands(rules, seen, viewer) : [];
    return { viewer, state: seen, active: activeFaction(state), legal, canUndo: before !== null };
  };

  const publish = (events: readonly GameEvent[]) => tell({ events, view: view() });
  const tell = (update: SessionUpdate) => {
    for (const listener of [...listeners]) listener(update);
  };

  const accept = (next: GameState, all: readonly GameEvent[], command: Command) => {
    const events = eventsFor(rules, state, all, viewer);
    const same = activeFaction(next) === viewer && isHuman(viewer);
    before = same && revealsNothing(events) ? state : null;
    state = next;
    onStep?.(state, command);
    // A battle among others: nothing of it is told, and there are hundreds of commands
    if (events.length > 0 || isWorldCommand(command) || view().state.battle) publish(events);
    const active = activeFaction(state);
    if (active !== null && active !== viewer && isHuman(active)) {
      viewer = active;
      publish([]);
    }
  };

  // Once nobody is active any more, `apply` gives the better reason
  const othersTurn = () => {
    const active = activeFaction(state);
    return active !== null && (active !== viewer || !isHuman(active));
  };

  const playOthers = async () => {
    try {
      for (;;) {
        const faction = activeFaction(state);
        if (closed || faction === null || isHuman(faction)) return;
        const command = await ai(viewFor(rules, state, faction), faction);
        if (closed) return;
        const result = apply(rules, state, command);
        if (!result.ok) throw new Error(`AI of ${faction}: ${result.reason} ${JSON.stringify(command)}`);
        accept(result.state, result.events, command);
      }
    } catch (error) {
      if (!closed) onError(error);
    }
  };

  return {
    view,
    preview(command) {
      if (othersTurn()) return { ok: false, reason: "notYourTurn" };
      return foresee(rules, viewFor(rules, state, viewer), command);
    },
    async send(command) {
      // Never inside the call: a listener that sends would otherwise mix up the order for the others
      await null;
      if (closed) throw new Error("The session is closed");
      if (othersTurn()) return { ok: false, reason: "notYourTurn" };
      const result = apply(rules, state, command);
      if (!result.ok) return result;
      accept(result.state, result.events, command);
      if (started) void playOthers();
      return { ok: true };
    },
    async undo() {
      // As with `send`
      await null;
      if (closed) throw new Error("The session is closed");
      if (!before) return false;
      state = before;
      before = null;
      onStep?.(state, null);
      tell({ events: [], view: view(), undone: true });
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    start() {
      if (started) return;
      started = true;
      void playOthers();
    },
    close() {
      closed = true;
      listeners.clear();
    },
  };
}

/** The human whose turn it is, otherwise any human. Without humans someone watches the AIs: any faction will do. */
function firstViewer(state: GameState): FactionId {
  const factions = Object.keys(state.controllers);
  const humans = factions.filter((faction) => state.controllers[faction] === "human");
  const active = activeFaction(state);
  const viewer = humans.find((faction) => faction === active) ?? humans[0] ?? factions[0];
  if (viewer === undefined) throw new Error("A game without factions");
  return viewer;
}
