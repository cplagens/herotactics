// Between two people who share a device: hides everything until the next one has it in their hands (GAME_DESIGN §4.8).
import type { FactionId } from "../../core/state.ts";
import { t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { fillDialog } from "./dialog.ts";
import { factionName } from "./worldInfo.ts";

export type Handover = {
  readonly element: HTMLDialogElement;
  /** Hides the map at once. Answers when the next one is ready. `note` is for whoever gives the device away. */
  readonly to: (faction: FactionId, day: number, note: string | null) => Promise<void>;
  readonly close: () => void;
};

export function handover(story: StoryPack): Handover {
  let ready = () => {};
  const element = el("dialog", {
    class: "city-screen end-screen handover",
    on: {
      close: () => ready(),
      // Escape is pressed too easily, and then the wrong one sees the map
      cancel: (event) => event.preventDefault(),
    },
  });
  return {
    element,
    to: (faction, day, note) =>
      new Promise((resolve) => {
        ready = resolve;
        const name = factionName(story, faction);
        fillDialog(
          element,
          el("h1", {}, t("handover.title", { faction: name })),
          ...(note ? [el("p", {}, el("strong", {}, note))] : []),
          el("p", {}, t("handover.text", { day })),
          el(
            "div",
            { class: "end-actions" },
            button(t("handover.ready"), () => element.close(), "primary"),
          ),
        );
      }),
    close() {
      ready = () => {};
      if (element.open) element.close();
    },
  };
}
