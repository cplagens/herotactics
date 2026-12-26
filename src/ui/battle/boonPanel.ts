// After a cleared wave: what is on offer, one of it to take. It lies over the board until something is taken or the player
// wants to look first. Then it comes back with the next own squad, because an item goes to the one whose turn it is.
import { boonDef } from "../../core/battle/boons.ts";
import { findSquad } from "../../core/battle/state.ts";
import { itemDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { SessionView } from "../../session/session.ts";
import type { BoonDef, StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { itemTexts } from "../ladder/gearCards.ts";
import { fullName, type Names } from "./names.ts";

export function boonPanel(
  story: StoryPack & Names,
  onTake: (boon: string) => void,
): {
  readonly element: HTMLElement;
  /** `quiet`: something is being played, or the AI plays. */
  readonly update: (view: SessionView, quiet: boolean) => void;
} {
  const element = el("section", { class: "boons", attrs: { "aria-label": t("boon.title") } });
  element.hidden = true;
  /** The turn in which the player wanted to look first. */
  let later: string | null = null;
  return {
    element,
    update(view, quiet) {
      const { battle } = view.state;
      const open = new Set(
        view.legal.flatMap((command) => (command.type === "takeBoon" ? command.boon : [])),
      );
      const active = battle && findSquad(battle, battle.active);
      const turn = `${battle?.round} ${battle?.active}`;
      const was = element.hidden;
      element.hidden = quiet || !battle?.waves || !active || open.size === 0 || later === turn;
      if (element.hidden || !battle?.waves || !active) return;
      const cards = battle.waves.offer.flatMap((id) => {
        const boon = boonDef(story, id);
        if (!boon) return [];
        const card = el(
          "button",
          { class: "boon", attrs: { type: "button" }, on: { click: () => onTake(id) } },
          el("strong", {}, storyText(story.texts, `boon.${id}`)),
          el("span", {}, boonText(story, boon, fullName(story, active))),
        );
        // Such as somebody to bring back, when nobody has fallen
        if (!open.has(id)) {
          card.disabled = true;
          card.append(el("span", { class: "muted" }, t("boon.notNow")));
        }
        return [card];
      });
      const wait = button(t("boon.later"), () => {
        later = turn;
        element.hidden = true;
      });
      element.replaceChildren(
        el("h2", {}, t("boon.title")),
        el("div", { class: "boon-cards" }, ...cards),
        wait,
      );
      if (was) element.querySelector<HTMLButtonElement>("button:enabled")?.focus();
    },
  };
}

/** `name`: who gets it, if it is something to carry. */
function boonText(story: StoryPack, boon: BoonDef, name: string): string {
  switch (boon.use) {
    case "shield":
      return t("boon.shield", { amount: boon.amount });
    case "heal":
      return t("boon.heal", { percent: boon.percent });
    case "revive":
      return t("boon.revive", { percent: boon.percent });
    case "orders":
      return t("boon.orders", { count: boon.count });
    case "item":
      return t("boon.item", { name, info: itemTexts(story, itemDef(story, boon.item)).join(". ") });
  }
}
