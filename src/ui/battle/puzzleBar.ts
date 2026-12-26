// In a puzzle: what there is to do, and how many own squads are still to come.
import { type BattleState, isStanding } from "../../core/battle/state.ts";
import { t } from "../../i18n/i18n.ts";
import { el } from "../el.ts";

export function puzzleBar(): {
  readonly element: HTMLElement;
  readonly update: (battle: BattleState) => void;
} {
  const element = el("p", { class: "circle-bar" });
  return {
    element,
    update({ deadline, squads }) {
      element.hidden = deadline === null;
      if (deadline === null) return;
      const left = squads.filter((one) => one.side === "attacker" && isStanding(one) && !one.acted).length;
      element.replaceChildren(
        el("strong", {}, t("battle.puzzle")),
        el("span", {}, t("battle.puzzleLeft", { count: left })),
      );
    },
  };
}
