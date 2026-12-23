// Buying and selling, one card for each resource: part of the city screen.
import type { FactionId } from "../../core/state.ts";
import { minus, moneyOf } from "../../core/world/economy.ts";
import type { WorldState } from "../../core/world/state.ts";
import { dealOf, rateOf, tradeRefusal } from "../../core/world/trade.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { card, group, note, type OnCommand } from "./dialog.ts";
import { amountsText } from "./worldEventText.ts";

const AMOUNTS = [1, 5, -5] as const;

export function tradeCards(
  story: StoryPack,
  world: WorldState,
  faction: FactionId,
  onCommand: OnCommand,
): HTMLElement {
  const money = moneyOf(story);
  const priceOf = (resource: string, amount: number) => {
    const { [money]: gain = 0 } = dealOf(story, world, faction, resource, amount);
    return amountsText(story, amount > 0 ? minus({ [money]: gain }) : { [money]: gain });
  };
  const cards = story.resources
    .filter(({ id }) => id !== money)
    .map(({ id }) => {
      const name = storyText(story.texts, `resource.${id}`);
      const actions = AMOUNTS.filter((amount) => !tradeRefusal(story, world, id, amount)).map((amount) => {
        const values = { amount: Math.abs(amount), price: priceOf(id, amount) };
        const text = t(amount > 0 ? "trade.buy" : "trade.sell", values);
        const one = button(text, () => onCommand({ type: "trade", resource: id, amount }), "quiet");
        one.setAttribute("aria-label", `${text}: ${name}`);
        return one;
      });
      const fact = t("trade.have", { amount: world.purses[faction]?.[id] ?? 0 });
      const none = note(t("reason.tooPoor"));
      return card(name, [fact], actions.length > 0 ? el("div", { class: "city-actions" }, ...actions) : none);
    });
  return group(t("trade.title"), cards, t("trade.note", { rate: rateOf(story, world, faction) }));
}
