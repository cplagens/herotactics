// Lets the AI play for people who have handed it their side (GAME_DESIGN §6), one command after another and only
// after everything before has been shown, so that they can take over again at any time.
import type { Command } from "./core/commands.ts";
import type { FactionId } from "./core/state.ts";
import type { ChooseCommand } from "./session/local.ts";
import type { SessionView } from "./session/session.ts";

export type Automatic = {
  /** Whether the AI plays for this faction. */
  readonly has: (faction: FactionId) => boolean;
  readonly toggle: (faction: FactionId) => void;
  /** Call whenever something else is shown, and after `toggle`. */
  readonly go: () => void;
};

export function createAutomatic(options: {
  readonly choose: ChooseCommand;
  /** What the player sees, null while something is still being played. */
  readonly shown: () => SessionView | null;
  readonly send: (command: Command) => void;
  readonly onError: (error: unknown) => void;
}): Automatic {
  const { choose, shown, send, onError } = options;
  const factions = new Set<FactionId>();
  let thinking: SessionView | null = null;
  return {
    has: (faction) => factions.has(faction),
    toggle(faction) {
      if (!factions.delete(faction)) factions.add(faction);
    },
    go() {
      const view = shown();
      if (!view || view === thinking || view.active !== view.viewer || !factions.has(view.viewer)) return;
      thinking = view;
      choose(view.state, view.viewer).then((command) => {
        if (thinking === view) thinking = null;
        // They may have taken their side back meanwhile, and even played on
        if (shown() === view && factions.has(view.viewer)) send(command);
      }, onError);
    },
  };
}
