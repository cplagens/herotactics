// A battle in the middle of a game on the world map: the same screen as any other, but the session goes on around it.
// Belongs to the entry point, like battle.ts.
import { openBattle } from "./battle.ts";
import { t } from "./i18n/i18n.ts";
import type { Session, SessionUpdate, SessionView } from "./session/session.ts";
import type { WorkerAi } from "./session/workerAi.ts";
import type { StoryPack } from "./story/types.ts";
import { factionName } from "./ui/world/worldInfo.ts";
import { leaveLink } from "./ui/world/worldScreen.ts";

export type WorldBattle = {
  readonly element: HTMLElement;
  /** Call once the element is in the page. */
  readonly start: () => void;
  /** Everything that happens in the session, in order: the map may still be busy when the battle has begun. */
  readonly tell: (update: SessionUpdate) => void;
  /** Once the player has seen enough of the end. A rival who has attacked goes on at once, the screen does not. */
  readonly left: Promise<void>;
  readonly close: () => void;
};

export function worldBattle(
  story: StoryPack,
  session: Session,
  ai: WorkerAi,
  /** The moment in which it began. */
  begun: SessionView,
  onError: (error: unknown) => void,
): WorldBattle {
  const listeners = new Set<(update: SessionUpdate) => void>();
  const relay: Session = {
    ...session,
    view: () => begun,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  const { battle } = begun.state;
  let leave = () => {};
  const left = new Promise<void>((done) => {
    leave = done;
  });
  const enemy = Object.values(battle?.sides ?? {}).find((faction) => faction !== begun.viewer) ?? "";
  const screen = openBattle(story, relay, ai, {
    title: t(battle?.sides.attacker === begun.viewer ? "worldEvent.battleStarted" : "worldEvent.attacked", {
      faction: factionName(story, enemy),
    }),
    back: leaveLink(story),
    done: t("world.battleEnd"),
    onDone() {
      leave();
      // Whoever has begun it ends it (D27)
      if (battle?.sides.attacker === begun.viewer) session.send({ type: "closeBattle" }).catch(onError);
    },
    onError,
  });
  let stop = () => {};
  return {
    element: screen.element,
    left,
    start() {
      stop = screen.start();
    },
    tell(update) {
      for (const listener of listeners) listener(update);
    },
    close() {
      stop();
      listeners.clear();
      screen.element.remove();
    },
  };
}
