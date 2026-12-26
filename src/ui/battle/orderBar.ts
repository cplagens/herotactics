// Who acts when: the rest of this round and the whole next one. Tapping a squad shows its values.
import { isCaptain } from "../../core/battle/captain.ts";
import { turnQueue } from "../../core/battle/order.ts";
import type { BattleState, Side, Squad } from "../../core/battle/state.ts";
import type { Hex } from "../../core/hex.ts";
import { kindOf, unitDef } from "../../core/rules.ts";
import { t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { unitName } from "./names.ts";

export type OrderBar = { readonly element: HTMLElement; readonly update: (battle: BattleState) => void };

/** A picture of a unit on a side, null if there is none: then it is known by its letters. */
export type Portraits = (unit: string, side: Side) => HTMLCanvasElement | null;

export function orderBar(
  story: StoryPack,
  letters: ReadonlyMap<string, string>,
  portraits: Portraits,
  onInspect: (hex: Hex) => void,
): OrderBar {
  const element = el("ol", { class: "order-bar", attrs: { "aria-label": t("battle.order") } });

  const chip = (battle: BattleState, squad: Squad, active: boolean) => {
    const { health } = unitDef(story, squad.unit);
    const leads = isCaptain(battle, squad);
    const values = t("squad.health", { health: squad.health, most: health });
    const name = [
      unitName(story, squad.unit),
      values,
      ...(active ? [t("battle.active")] : []),
      ...(leads ? [t("squad.captain")] : []),
    ].join(", ");
    const colour = story.look.theme.factions[battle.sides[squad.side]]?.colour;
    return el(
      "li",
      {},
      el(
        "button",
        {
          class: `order-chip ${squad.side}${active ? " active" : ""}${leads ? " captain" : ""}`,
          vars: colour ? { "--faction": colour } : {},
          attrs: { type: "button", "aria-label": name, title: name },
          on: { click: () => onInspect(squad.hex) },
        },
        portraits(kindOf(squad.unit), squad.side) ?? el("strong", {}, letters.get(kindOf(squad.unit)) ?? "?"),
        el("span", {}, String(squad.health)),
      ),
    );
  };

  return {
    element,
    update(battle) {
      const { current, next: later } = turnQueue(story, battle);
      // A puzzle is over by then
      const next = battle.deadline === battle.round ? [] : later;
      element.replaceChildren(
        ...current.map((squad) => chip(battle, squad, squad.id === battle.active)),
        ...(next.length > 0
          ? [el("li", { class: "order-round" }, t("battle.round", { round: battle.round + 1 }))]
          : []),
        ...next.map((squad) => chip(battle, squad, false)),
      );
    },
  };
}
