// What is needed now and then, behind one button: the room belongs to the map.
import { t } from "../i18n/i18n.ts";
import { el } from "./el.ts";

export type Menu = { readonly element: HTMLElement; readonly close: () => void };

/** Closes after a choice, except for one inside `data-stay`, and on a tap elsewhere in `frame`. */
export function menu(frame: HTMLElement, ...items: readonly HTMLElement[]): Menu {
  const name = t("hud.menu");
  const opener = el("summary", { class: "button", attrs: { "aria-label": name, title: name } }, "☰");
  const panel = el("div", { class: "menu-items" }, ...items);
  const element = el("details", { class: "menu" }, opener, panel);
  const close = () => {
    if (panel.contains(document.activeElement)) opener.focus();
    element.open = false;
  };
  panel.addEventListener("click", ({ target }) => {
    if (target instanceof Element && target.closest(".button") && !target.closest("[data-stay]")) close();
  });
  element.addEventListener("keydown", ({ key }) => {
    if (key === "Escape") close();
  });
  frame.addEventListener("pointerdown", ({ target }) => {
    if (target instanceof Node && !element.contains(target)) element.open = false;
  });
  return { element, close };
}
