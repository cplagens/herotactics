// The pages of the camp, and the menu that leads to them. It also says where the purse is enough for something.
import type { Offers } from "../../core/ladderOffers.ts";
import { t } from "../../i18n/i18n.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";

export const CAMP_PAGES = ["fight", "army", "recruit", "gear", "more"] as const;
export type CampPage = (typeof CAMP_PAGES)[number];

const offersOn = (page: CampPage, { recruits, rises, wares }: Offers): number =>
  page === "recruit" ? recruits : page === "army" ? rises : page === "gear" ? wares : 0;

/** `deeper`: something of the open page has a page of its own, and its entry leads back. */
export function campMenu(
  open: CampPage,
  deeper: boolean,
  offers: Offers,
  onGo: (page: CampPage) => void,
): HTMLElement {
  const entries = CAMP_PAGES.map((page) => {
    const name = t(`camp.${page}`);
    const count = offersOn(page, offers);
    const entry = button(name, () => (page !== open || deeper) && onGo(page), "camp-entry");
    if (page === open) entry.setAttribute("aria-current", "page");
    entry.setAttribute("aria-label", count > 0 ? t("camp.offers", { name, count }) : name);
    // How many squads wait is worth a number, how much there is to buy is not
    if (count > 0)
      entry.append(
        page === "army"
          ? el("span", { class: "camp-count" }, String(count))
          : el("span", { class: "camp-count dot" }),
      );
    return entry;
  });
  return el("nav", { class: "camp-menu", attrs: { "aria-label": t("camp.menu") } }, ...entries);
}
