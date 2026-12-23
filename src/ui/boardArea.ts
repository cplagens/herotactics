// The place for a map or battlefield that is drawn by Phaser. It can have the focus: then the keys choose hexes, and
// a line tells which ones do what. Without the focus the arrow keys move the map.
import { t } from "../i18n/i18n.ts";
import { el } from "./el.ts";

/** `parts`: the area, and the line that has to follow right after it in the page. */
export type BoardArea = { readonly area: HTMLElement; readonly parts: readonly HTMLElement[] };

export function boardArea(name: string, className = "board-area"): BoardArea {
  const hint = el("p", { class: "key-hint panel", attrs: { id: "key-hint" } }, t("keys.hint"));
  const area = el("div", {
    class: className,
    // "application": a screen reader then leaves the arrow keys to the game
    attrs: { role: "application", tabindex: 0, "aria-label": name, "aria-describedby": hint.id },
  });
  return { area, parts: [area, hint] };
}
