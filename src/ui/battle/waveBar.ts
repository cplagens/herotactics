// Where enemies come wave by wave: which one it is, and when the next one comes at the latest.
import type { BattleState } from "../../core/battle/state.ts";
import { t } from "../../i18n/i18n.ts";
import { el } from "../el.ts";

export function waveBar(): {
  readonly element: HTMLElement;
  readonly update: (battle: BattleState) => void;
} {
  const element = el("p", { class: "circle-bar" });
  return {
    element,
    update({ waves, round }) {
      element.hidden = !waves;
      if (!waves) return;
      const { all, coming, since, every } = waves;
      element.replaceChildren(
        el("strong", {}, t("battle.wave", { number: all - coming.length, all })),
        el(
          "span",
          {},
          coming.length > 0
            ? t("battle.nextWave", { round: Math.max(round + 1, since + every) })
            : t("battle.lastWave"),
        ),
      );
    },
  };
}
