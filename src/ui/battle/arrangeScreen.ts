// Before the first turn: the board, a few lines, and the button that begins. The same frame as in the battle.
import type { BattleState } from "../../core/battle/state.ts";
import type { Hex } from "../../core/hex.ts";
import { t } from "../../i18n/i18n.ts";
import { boardArea } from "../boardArea.ts";
import { button, enable } from "../button.ts";
import { el } from "../el.ts";
import { hudCard } from "../hudCard.ts";
import { withKey } from "../keys.ts";
import { menu } from "../menu.ts";
import { type Turn, turnButtons } from "../turnButtons.ts";
import { infoOf, reservesText, type Told } from "./infoText.ts";
import { orderBar, type Portraits } from "./orderBar.ts";

/** `asked`: where somebody stands whom the player wants to know about. `held`: a figure waits for its new place. */
export type Arranging = {
  readonly battle: BattleState;
  readonly asked: Hex | null;
  readonly held: boolean;
  /** Whoever is held could become captain. */
  readonly canLead: boolean;
  readonly changed: boolean;
};
export type ArrangeScreen = {
  readonly element: HTMLElement;
  readonly boardArea: HTMLElement;
  readonly update: (now: Arranging) => void;
  /** Enter begins the battle, as long as nobody chooses hexes by key. */
  readonly focus: () => void;
};

export function arrangeScreen(
  story: Told,
  { title, back }: { readonly title: string; readonly back: HTMLElement },
  letters: ReadonlyMap<string, string>,
  portraits: Portraits,
  on: {
    readonly inspect: (hex: Hex) => void;
    readonly reset: () => void;
    /** The held figure becomes captain. */
    readonly appoint: () => void;
    readonly begin: () => void;
    readonly turn: (by: Turn) => void;
  },
): ArrangeScreen {
  const board = boardArea(t("battle.board"));
  const order = orderBar(story, letters, portraits, on.inspect);
  const card = hudCard(el("h2", {}, t("arrange.title")));
  const reset = withKey(button(t("arrange.reset"), on.reset), "Z");
  const lead = button(t("arrange.appoint"), on.appoint);
  lead.hidden = true;
  const begin = withKey(button(t("ladder.fight"), on.begin, "primary"), "S");
  const element = el("div", { class: "battle-screen" }, ...board.parts);
  element.append(
    el(
      "header",
      { class: "battle-header" },
      menu(element, back).element,
      el("h1", { class: "visually-hidden" }, title),
      order.element,
    ),
    turnButtons(on.turn),
    el(
      "div",
      { class: "hud-bottom" },
      card.element,
      el("div", { class: "battle-buttons" }, lead, reset, begin),
    ),
  );
  return {
    element,
    boardArea: board.area,
    update({ battle, asked, held, canLead, changed }) {
      lead.hidden = !canLead;
      order.update(battle);
      enable(reset, changed);
      const hint = [
        ...(battle.captains ? [el("p", {}, el("strong", {}, t("arrange.captain")))] : []),
        ...reservesText(story, battle),
        ...(story.note ? [el("p", {}, story.note)] : []),
        el("p", { class: "muted" }, t(held ? "arrange.where" : "arrange.hint")),
      ];
      const about =
        asked && !held
          ? infoOf(story, battle, { kind: "basic" }, { kind: "hex", hex: asked, refusal: null })
          : [];
      card.show(...(about.length > 0 ? about : hint));
    },
    focus: () => begin.focus({ preventScroll: true }),
  };
}
