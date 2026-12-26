// A game whose rules run in this browser: one person, or several in turn on the same device (ARCHITECTURE §5.1).
import { activeFaction, apply, legalCommands, revealsNothing } from "../core/apply.ts";
import { foresee } from "../core/battle/foresee.ts";
import { type Command, type GameEvent, isWorldCommand, isWorldEvent } from "../core/commands.ts";
import type { Rules } from "../core/rules.ts";
import type { FactionId, GameState } from "../core/state.ts";
import { eventsFor, type PlayerView, viewFor } from "../core/visibility.ts";
import { attitudeOf } from "../core/world/attitude.ts";
import { knownWorld } from "../core/world/known.ts";
import type { Session, SessionUpdate, SessionView } from "./session.ts";

/**
 * Picks the next command for a faction no human plays. Asynchronous, because it may think in a worker. `standIn`: it
 * only ends the turn of a person.
 */
export type ChooseCommand = (view: PlayerView, faction: FactionId, standIn?: boolean) => Promise<Command>;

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
  /** The states before the last commands that their player may still take back: one, but in a puzzle all of them. */
  let before: readonly GameState[] = [];
  let started = false;
  let closed = false;
  /** The AI plays the running battle for everyone, and nobody is told before it is decided. */
  let quick = false;
  /** The AI plays the rest of the viewer's turn. */
  let standIn = false;
  let playing = false;
  /** What people have not seen because somebody else had the device. */
  const missed = new Map<FactionId, readonly GameEvent[]>();

  // Factions without an entry, such as neutral guards, are played by the AI
  const isHuman = (faction: FactionId) => state.controllers[faction] === "human";

  /** Each judges by what it knows itself, so that people read what the AI will decide by. */
  const attitudes = (): SessionView["attitudes"] => {
    const { world } = state;
    if (!world) return {};
    return Object.fromEntries(
      world.factions
        .filter((faction) => faction !== viewer && !isHuman(faction))
        .map((faction) => [faction, attitudeOf(rules, knownWorld(rules, world, faction), faction, viewer)]),
    );
  };

  const view = (): SessionView => {
    const seen = viewFor(rules, state, viewer);
    const legal = isHuman(viewer) && !standIn ? legalCommands(rules, seen, viewer) : [];
    return {
      viewer,
      state: seen,
      active: activeFaction(state),
      legal,
      attitudes: attitudes(),
      standIn,
      canUndo: before.length > 0,
    };
  };

  const publish = (events: readonly GameEvent[]) => tell({ events, view: view() });
  const tell = (update: SessionUpdate) => {
    for (const listener of [...listeners]) listener(update);
  };

  const accept = (after: GameState, all: readonly GameEvent[], command: Command) => {
    // A battle is for people to decide
    if (command.type === "endDay" || after.battle) standIn = false;
    for (const person of others()) {
      const heard = eventsFor(rules, state, all, person).filter(isWorldEvent);
      if (heard.length > 0) missed.set(person, [...(missed.get(person) ?? []), ...heard]);
    }
    if (quick) {
      state = after;
      onStep?.(state, command);
      if (state.battle && !state.battle.winner) return;
      quick = false;
      const next = activeFaction(state);
      if (next !== null && next !== viewer && isHuman(next)) return changeViewer(next);
      return publish([]);
    }
    const events = eventsFor(rules, state, all, viewer);
    const same = activeFaction(after) === viewer && isHuman(viewer) && !standIn;
    // Without luck there is nothing to find out by trying
    if (same && state.battle?.deadline) before = [...before, state];
    else before = same && revealsNothing(events) ? [state] : [];
    state = after;
    onStep?.(state, command);
    // A battle among others: nothing of it is told, and there are hundreds of commands
    if (events.length > 0 || isWorldCommand(command) || view().state.battle) publish(events);
    const active = activeFaction(state);
    if (active !== null && active !== viewer && isHuman(active)) {
      changeViewer(active);
    }
  };

  /** Other people at this device. */
  const others = () => Object.keys(state.controllers).filter((one) => one !== viewer && isHuman(one));

  const changeViewer = (next: FactionId) => {
    viewer = next;
    before = [];
    const events = missed.get(next) ?? [];
    missed.delete(next);
    tell({ events: [], view: view(), ...(events.length > 0 ? { missed: events } : {}) });
  };

  // Once nobody is active any more, `apply` gives the better reason
  const othersTurn = () => {
    if (quick || standIn) return true;
    const active = activeFaction(state);
    return active !== null && (active !== viewer || !isHuman(active));
  };

  /** What the AI is asked with. In a quick battle it plays for all as if nobody else did. */
  const viewForAi = (faction: FactionId): PlayerView => {
    const seen = viewFor(rules, state, faction);
    if (!quick) return seen;
    const controllers = Object.fromEntries(Object.keys(state.controllers).map((one) => [one, "ai"] as const));
    return { ...seen, controllers };
  };

  const playOthers = async () => {
    if (playing) return;
    playing = true;
    try {
      for (;;) {
        const faction = activeFaction(state);
        if (closed || faction === null || (isHuman(faction) && !quick && !standIn)) return;
        const command = await ai(viewForAi(faction), faction, standIn);
        if (closed) return;
        const result = apply(rules, state, command);
        if (!result.ok) throw new Error(`AI of ${faction}: ${result.reason} ${JSON.stringify(command)}`);
        accept(result.state, result.events, command);
      }
    } catch (error) {
      if (!closed) onError(error);
    } finally {
      playing = false;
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
      const last = before.at(-1);
      if (!last) return false;
      state = last;
      before = before.slice(0, -1);
      onStep?.(state, null);
      tell({ events: [], view: view(), undone: true });
      return true;
    },
    async quick() {
      // As with `send`
      await null;
      if (closed) throw new Error("The session is closed");
      if (!state.battle || state.battle.winner) return false;
      quick = true;
      before = [];
      void playOthers();
      return true;
    },
    async finishTurn() {
      // As with `send`
      await null;
      if (closed) throw new Error("The session is closed");
      if (othersTurn() || !state.world || state.battle || activeFaction(state) === null) return false;
      standIn = true;
      before = [];
      void playOthers();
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

/** The human whose turn it is, otherwise any human. Without people someone watches the AIs: any faction will do. */
function firstViewer(state: GameState): FactionId {
  const factions = Object.keys(state.controllers);
  const people = factions.filter((faction) => state.controllers[faction] === "human");
  const active = activeFaction(state);
  const viewer = people.find((faction) => faction === active) ?? people[0] ?? factions[0];
  if (viewer === undefined) throw new Error("A game without factions");
  return viewer;
}
