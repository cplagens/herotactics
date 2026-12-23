// The card in the corner of map and battlefield: a few lines that fingers reach through, so that it never hides a
// goal. Its button unfolds everything there is to say, with the log below.
import { t } from "../i18n/i18n.ts";
import { button } from "./button.ts";
import { el } from "./el.ts";

export type HudCard = {
  readonly element: HTMLElement;
  readonly show: (...content: readonly Node[]) => void;
  /** Newest first. The latest lines are seen for a moment even while the card is folded. */
  readonly tell: (text: string) => void;
  /** Empties the log: somebody else is going to read it. */
  readonly forget: () => void;
  readonly unfold: () => void;
};

/** More than a round of a large battle; older lines are of no use. */
const MAX_LOG = 40;

/** Only seen in the unfolded card. */
export const MORE = "more";

export function hudCard(...head: readonly HTMLElement[]): HudCard {
  const info = el("div", { class: "battle-info", attrs: { "aria-live": "polite" } });
  const log = el("ol", { class: "battle-log muted", attrs: { role: "log", "aria-label": t("battle.log") } });
  const toggle = button("", () => set(!element.classList.contains("open")), "hud-more");
  const text = el("div", { class: "battle-text" }, info, log);
  const element = el(
    "section",
    { class: "hud-card" },
    el("div", { class: "hud-head" }, ...head, toggle),
    text,
  );
  const set = (open: boolean) => {
    element.classList.toggle("open", open);
    toggle.textContent = open ? "✕" : "ⓘ";
    toggle.setAttribute("aria-expanded", String(open));
    const name = t(open ? "hud.less" : "hud.more");
    toggle.setAttribute("aria-label", name);
    toggle.title = name;
    // Can only be scrolled, also by key, while it is unfolded
    if (open) text.tabIndex = 0;
    else text.removeAttribute("tabindex");
  };
  set(false);
  return {
    element,
    show: (...content) => info.replaceChildren(...content),
    tell(line) {
      log.prepend(el("li", {}, line));
      while (log.childElementCount > MAX_LOG) log.lastElementChild?.remove();
    },
    forget: () => log.replaceChildren(),
    unfold: () => set(true),
  };
}
