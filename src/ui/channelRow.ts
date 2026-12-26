// What is heard, music or sounds: a switch with its key, and beside it how loud.
import { t } from "../i18n/i18n.ts";
import { button } from "./button.ts";
import { el } from "./el.ts";
import { withKey } from "./keys.ts";

export type Channel = {
  readonly on: boolean;
  /** Percent of what the story asks for. */
  readonly volume: number;
  readonly turn: (on: boolean) => void;
  readonly setVolume: (volume: number) => void;
};

/** Above 100: some phones are quiet. */
export const LOUDEST = 150;
const STEP = 10;

/** `channel`: null if there is nothing to hear, then the row is hidden. */
export function channelRow(channel: Channel | null, name: string, key: string): HTMLElement {
  const toggle = withKey(
    button(name, () => show(toggle.getAttribute("aria-pressed") !== "true")),
    key,
  );
  const slider: HTMLInputElement = el("input", {
    attrs: { type: "range", min: 0, max: LOUDEST, step: STEP, "aria-label": t("volume.title", { name }) },
    on: {
      input: () => {
        const volume = slider.valueAsNumber;
        channel?.setVolume(volume);
        say(volume);
        // Whoever makes it louder wants to hear it
        if (volume > 0 && toggle.getAttribute("aria-pressed") !== "true") show(true);
      },
    },
  });
  const show = (on: boolean) => {
    toggle.setAttribute("aria-pressed", String(on));
    channel?.turn(on);
  };
  const say = (volume: number) => slider.setAttribute("aria-valuetext", t("volume.value", { volume }));
  toggle.setAttribute("aria-pressed", String(channel?.on ?? false));
  slider.value = String(channel?.volume ?? 100);
  say(channel?.volume ?? 100);
  const row = el("div", { class: "channel" }, toggle, slider);
  row.hidden = channel === null;
  return row;
}
