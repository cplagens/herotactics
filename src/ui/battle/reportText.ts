// The report after a battle: the turns that decided it, and what else would have been possible.
import type { Foreseen } from "../../core/battle/foresee.ts";
import type { BattleState, Side } from "../../core/battle/state.ts";
import type { BattleEvent } from "../../core/commands.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { eventText, foreseenText } from "./eventText.ts";
import { squadName } from "./names.ts";

export type ReportEntry = {
  /** When the turn began. */
  readonly battle: BattleState;
  readonly events: readonly BattleEvent[];
  /** Whose view it is, and whether the turn was good for that side (above 0). */
  readonly side: Side;
  readonly swing: number;
  /** What would have been clearly better. */
  readonly instead: readonly Foreseen[] | null;
};

export function reportText(story: StoryPack, entries: readonly ReportEntry[]): Node[] {
  if (entries.length === 0) return [el("p", { class: "muted" }, t("report.none"))];
  return [
    el("h3", {}, t("report.heading")),
    el("ol", { class: "battle-report" }, ...entries.map((entry) => el("li", {}, ...entryText(story, entry)))),
  ];
}

function entryText(story: StoryPack, { battle, events, side, swing, instead }: ReportEntry): Node[] {
  const squad = squadName(story, battle, battle.active);
  const gained = swing >= 0 === (side === "attacker") ? "attacker" : "defender";
  const verdict = instead
    ? t("report.missed")
    : t("report.good", { side: storyText(story.texts, `faction.${battle.sides[gained]}`) });
  const list = (texts: readonly string[]) => el("ul", {}, ...texts.map((text) => el("li", {}, text)));
  // Without the board of that time, a move says nothing, unless it is all there was
  const deeds = events.filter(({ type }) => type !== "squadMoved");
  return [
    el("p", {}, el("strong", {}, t("report.turn", { round: battle.round, squad })), ` ${verdict}`),
    list((deeds.length > 0 ? deeds : events).map((event) => eventText(story, battle, event))),
    ...(instead
      ? [el("p", {}, t("report.instead")), list(instead.map((event) => foreseenText(story, battle, event)))]
      : []),
  ];
}
