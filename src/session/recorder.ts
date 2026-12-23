// Decides which moments of a game are worth a save (ARCHITECTURE §8). Listens to the session, keeps nothing itself.
import type { Command } from "../core/commands.ts";
import type { Rules } from "../core/rules.ts";
import { type Replay, type Save, toSave } from "../core/save.ts";
import type { GameState } from "../core/state.ts";

/**
 * `running`: where the game stands, after every command. `day`: the morning of a person. `battle`: the last moment
 * before one that a person begins, so that it can also be avoided.
 */
export type Moment = "running" | "day" | "battle";

export type Recorder = {
  /** Once, before the first command: a new game begins with its first morning. */
  readonly begin: () => void;
  /** After every command. Null: the last one was taken back. */
  readonly step: (state: GameState, command: Command | null) => void;
  /** The game as it is now. */
  readonly now: () => Save;
};

export function createRecorder(
  rules: Rules,
  initial: GameState,
  /** How the game got here, if it was loaded. */
  loaded: Replay | null,
  onMoment: (moment: Moment, save: Save) => void,
): Recorder {
  let state = initial;
  // Begins anew each morning: otherwise the save would grow with the length of the game
  let replay: Replay = loaded ?? { from: initial, commands: [] };
  const now = () => toSave(rules, state, replay);
  return {
    now,
    begin() {
      onMoment("day", now());
      onMoment("running", now());
    },
    step(next, command) {
      const before = now();
      state = next;
      const { from, commands } = replay;
      replay = { from, commands: command ? [...commands, command] : commands.slice(0, -1) };
      // Of others it would tell the player that they fight, and one could not avoid it by going back
      if (!before.state.battle && next.battle && isTurnOfPerson(before.state)) onMoment("battle", before);
      if (isMorning(before.state, next)) {
        replay = { from: next, commands: [] };
        onMoment("day", now());
      }
      onMoment("running", now());
    },
  };
}

const isTurnOfPerson = ({ world, controllers }: GameState): boolean =>
  world !== null && controllers[world.turn] === "human";

function isMorning({ world: before }: GameState, state: GameState): boolean {
  const { world } = state;
  if (!before || !world || !isTurnOfPerson(state)) return false;
  return before.day !== world.day || before.turn !== world.turn;
}
