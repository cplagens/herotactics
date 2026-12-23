// What the dialogs over the world map have in common: cards in groups, and a page that is built anew after every
// command without losing the place.
import type { RuleError } from "../../core/commands.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import { t } from "../../i18n/i18n.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";

export type OnCommand = (command: WorldCommand) => void;

export const card = (
  title: string,
  facts: readonly string[],
  action: Node | string,
  image?: Node | null,
): HTMLElement =>
  el(
    "li",
    { class: "city-card" },
    image ?? "",
    el(
      "div",
      { class: "city-text" },
      el("strong", {}, title),
      ...facts.filter(Boolean).map((fact) => el("span", { class: "muted" }, fact)),
    ),
    action,
  );

export const note = (text: string): HTMLElement => el("span", { class: "city-refusal" }, text);

/** A button, or why there is none. */
export function offer(
  text: string,
  name: string,
  refusal: RuleError | null,
  command: WorldCommand,
  onCommand: OnCommand,
): HTMLElement {
  if (refusal) return note(t(`reason.${refusal}`));
  const element = button(text, () => onCommand(command), "primary");
  element.setAttribute("aria-label", `${text}: ${name}`);
  return element;
}

export const group = (title: string, cards: readonly Node[], text = ""): HTMLElement =>
  el(
    "section",
    {},
    el("h2", {}, title),
    ...(text ? [el("p", { class: "muted" }, text)] : []),
    el("ul", { class: "city-cards" }, ...cards),
  );

/** Shows `children` and opens the dialog. Whoever reads further down stays there, and so does the focus. */
export function fillDialog(element: HTMLDialogElement, ...children: readonly Node[]): void {
  const at = element.scrollTop;
  const focused = document.activeElement?.getAttribute("aria-label");
  element.replaceChildren(...children);
  if (!element.open) element.showModal();
  const again = [...element.querySelectorAll("button")].find(
    (one) => focused && one.getAttribute("aria-label") === focused,
  );
  again?.focus({ preventScroll: true });
  element.scrollTop = at;
}

export const dialogHeader = (element: HTMLDialogElement, title: string, ...more: readonly Node[]) =>
  el(
    "header",
    { class: "setup-header city-header" },
    button(t("battle.back"), () => element.close()),
    el("h1", {}, title),
    ...more,
  );
