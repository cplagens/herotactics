// Which order goes along into the battle, and what the enemies can call.
import { ordersOf } from "../../core/ladderOrders.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { OrderDef, StoryPack } from "../../story/types.ts";
import { orderText } from "../battle/squadText.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";

/** Nothing if there is nothing to choose. */
export const orderCards = (
  { texts }: StoryPack,
  orders: readonly OrderDef[],
  chosen: string | undefined,
  onOrder: (id: string) => void,
): HTMLElement[] => {
  const [first] = orders;
  if (!first || orders.length < 2) return [];
  const cards = orders.map((order) => ({
    value: order.id,
    title: storyText(texts, `order.${order.id}`),
    text: orderText(order),
  }));
  const now = orders.find(({ id }) => id === chosen) ?? first;
  return [choiceCards("order", t("order.title"), cards, now.id, onOrder)];
};

/** What a faction can call once: both sides have one, and whoever knows the other can prepare. */
export function orderLine(story: StoryPack, faction: string, id?: string): HTMLElement[] {
  const orders = ordersOf(story, faction);
  const order = orders.find((one) => one.id === id) ?? orders[0];
  if (!order) return [];
  const names = {
    faction: storyText(story.texts, `faction.${faction}`),
    order: storyText(story.texts, `order.${order.id}`),
  };
  return [el("p", { class: "muted" }, t("ladder.order", { ...names, info: orderText(order) }))];
}
