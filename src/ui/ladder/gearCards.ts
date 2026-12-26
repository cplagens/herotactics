// In the camp of a ladder: what the squads can carry. Pieces that were bought change hands for free, the others have a
// price.
import type { LadderState } from "../../core/ladder.ts";
import { canCarry, gearOf, waresOf } from "../../core/ladderGear.ts";
import { itemDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { ItemDef, LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { abilityText } from "../battle/squadText.ts";
import { el } from "../el.ts";
import { calledText, priced, valueTexts } from "./unitCards.ts";

export type OnGear = {
  readonly onBuy: (item: string) => void;
  /** Null: nobody carries it. */
  readonly onGive: (item: string, id: string | null) => void;
};

export const itemName = ({ texts }: StoryPack, item: string): string => storyText(texts, `item.${item}`);

export function itemTexts(story: StoryPack, item: ItemDef): string[] {
  const { ability, far } = item;
  return [
    valueTexts(item).join(" · "),
    ...(ability ? [`${t(`ability.${ability.use}`)}: ${abilityText(story, ability, 1)}`] : []),
    ...(far ? [t("gear.far")] : []),
  ].filter(Boolean);
}

function itemCard(story: StoryPack, item: ItemDef, action: Node): HTMLElement {
  return el(
    "div",
    { class: "city-card" },
    el(
      "div",
      { class: "city-text" },
      el("strong", {}, itemName(story, item.id)),
      ...itemTexts(story, item).map((text) => el("span", {}, text)),
      action,
    ),
  );
}

/** Two of the same unit are told apart by their place in the army. */
function carrier(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  item: ItemDef,
  { onGive }: OnGear,
): HTMLElement {
  const able = state.squads
    .map((squad, index) => ({ ...squad, place: index + 1 }))
    .filter(({ unit }) => canCarry(story, item.id, unit));
  const by = state.gear?.[item.id] ?? null;
  const option = (value: string, text: string) =>
    el("option", { attrs: { value, selected: value === (by ?? "") } }, text);
  const name = t("gear.who", { item: itemName(story, item.id) });
  const choice = el(
    "select",
    { attrs: { "aria-label": name } },
    option("", t("gear.nobody")),
    ...able.map((squad) => {
      const { id, place } = squad;
      const other = gearOf(state, id);
      const busy = other && other !== item.id ? ` (${itemName(story, other)})` : "";
      return option(id, `${place}. ${calledText(story, def, state, squad)}${busy}`);
    }),
  );
  choice.addEventListener("change", () => onGive(item.id, choice.value || null));
  return choice;
}

/** Nothing as long as there is nothing to buy or to carry. */
export function gearSection(story: StoryPack, def: LadderDef, state: LadderState, on: OnGear): HTMLElement[] {
  const owned = Object.keys(state.gear ?? {}).map((id) => itemDef(story, id));
  const wares = state.squads.length > 0 ? waresOf(story, def, state) : [];
  if (owned.length + wares.length === 0) return [];
  return [
    el(
      "section",
      {},
      el("h2", {}, t("gear.title")),
      el("p", { class: "muted" }, t("gear.info")),
      el(
        "div",
        { class: "city-cards" },
        ...owned.map((item) => itemCard(story, item, carrier(story, def, state, item, on))),
        ...wares.map((item) => {
          const label = t("gear.buyLabel", { item: itemName(story, item.id) });
          return itemCard(
            story,
            item,
            priced(story, state, item.cost, t("gear.buy"), label, () => on.onBuy(item.id)),
          );
        }),
      ),
    ),
  ];
}
