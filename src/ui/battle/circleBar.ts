// Where a battle is about a circle: what it is about, and how many points each side has. Always in sight, because with it
// a battle can be over although everybody still stands.
import { circlesOf } from "../../core/battle/goal.ts";
import type { BattleState, Side } from "../../core/battle/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";

export function circleBar(story: StoryPack): {
  readonly element: HTMLElement;
  readonly update: (battle: BattleState) => void;
} {
  const element = el("p", { class: "circle-bar" });
  const score = ({ sides, goal }: BattleState, side: Side) => {
    const faction = sides[side];
    const colour = story.look.theme.factions[faction]?.colour;
    const values = {
      side: storyText(story.texts, `faction.${faction}`),
      points: goal?.points[side] ?? 0,
    };
    return el("span", { vars: colour ? { "--faction": colour } : {} }, t("battle.circlePoints", values));
  };
  return {
    element,
    update(battle) {
      element.hidden = !battle.goal;
      if (!battle.goal) return;
      element.replaceChildren(
        el(
          "strong",
          {},
          t(circlesOf(battle).length > 1 ? "battle.circles" : "battle.circle", {
            needed: battle.goal.needed,
          }),
        ),
        score(battle, "attacker"),
        score(battle, "defender"),
      );
    },
  };
}
