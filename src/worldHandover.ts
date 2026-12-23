// Several people at one device (GAME_DESIGN §4.8): the screen between them, and what each has missed. Belongs to the
// entry point, like world.ts.
import { type GameEvent, isWorldEvent } from "./core/commands.ts";
import type { FactionId, GameState } from "./core/state.ts";
import type { SessionUpdate, SessionView } from "./session/session.ts";
import type { StoryPack } from "./story/types.ts";
import { type Handover, handover } from "./ui/world/handover.ts";
import { worldEventText } from "./ui/world/worldEventText.ts";

export type WorldHandover = Pick<Handover, "element" | "close"> & {
  /** Hides the map at once. Answers when the viewer of this view is ready. */
  readonly to: (view: SessionView, note?: string | null) => Promise<void>;
  /** Call for every update: what somebody has missed can come in the middle of a battle. */
  readonly keep: (update: SessionUpdate) => void;
  /** Tells the reader what they have missed, once. */
  readonly read: (reader: FactionId) => void;
};

export const isShared = ({ controllers }: GameState): boolean =>
  Object.values(controllers).filter((controller) => controller === "human").length > 1;

export function worldHandover(story: StoryPack, tell: (text: string) => void): WorldHandover {
  const page = handover(story);
  const unread = new Map<FactionId, readonly GameEvent[]>();
  return {
    element: page.element,
    close: page.close,
    to: ({ viewer, state }, note = null) => page.to(viewer, state.world?.day ?? 1, note),
    keep({ missed, view: { viewer } }) {
      if (missed) unread.set(viewer, [...(unread.get(viewer) ?? []), ...missed]);
    },
    read(reader) {
      const events = unread.get(reader) ?? [];
      unread.delete(reader);
      for (const event of events) {
        const text = isWorldEvent(event) && worldEventText(story, event, reader);
        if (text) tell(text);
      }
    },
  };
}
