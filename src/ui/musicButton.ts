import { t } from "../i18n/i18n.ts";
import { button } from "./button.ts";
import { withKey } from "./keys.ts";

export type MusicSwitch = { readonly on: boolean; readonly turn: (on: boolean) => void };

/** Hidden if there is nothing to hear. */
export function musicButton(music: MusicSwitch | null): HTMLButtonElement {
  const element = button(t("music.title"), () => {
    const on = element.getAttribute("aria-pressed") !== "true";
    element.setAttribute("aria-pressed", String(on));
    music?.turn(on);
  });
  element.setAttribute("aria-pressed", String(music?.on ?? false));
  element.hidden = music === null;
  return withKey(element, "J");
}
