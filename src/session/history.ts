// What happened in a battle, turn by turn, for the report at its end. Listens to the updates like everyone else.
import type { BattleState } from "../core/battle/state.ts";
import { type BattleEvent, battleEvents } from "../core/commands.ts";
import type { SessionUpdate, SessionView } from "./session.ts";

export type PlayedTurn = {
  readonly before: BattleState;
  readonly after: BattleState;
  /** Without what belongs to the turn after it. */
  readonly events: readonly BattleEvent[];
};

export type History = {
  readonly add: (update: SessionUpdate) => void;
  /** All that are over. */
  readonly turns: () => readonly PlayedTurn[];
};

export function createHistory({ state }: SessionView): History {
  const turns: PlayedTurn[] = [];
  let before = state.battle;
  /** One entry for each command of the turn so far. */
  let commands: (readonly BattleEvent[])[] = [];
  return {
    turns: () => turns,
    add({ events: all, undone, view }) {
      const events = battleEvents(all);
      const { battle } = view.state;
      if (!before || !battle) return;
      if (undone) commands.pop();
      if (events.length === 0) return;
      commands.push(events);
      const end = events.findIndex(({ type }) => type === "turnStarted" || type === "battleEnded");
      if (end < 0) return;
      const own = [...commands.slice(0, -1).flat(), ...events.slice(0, end)];
      turns.push({ before, after: battle, events: own.filter(({ type }) => type !== "roundStarted") });
      before = battle;
      commands = [];
    },
  };
}
