// A battle that somebody has passed on: what there is to beat, who stands where, and afterwards who was better.
import type { BattleState } from "../../core/battle/state.ts";
import type { Challenge } from "../../core/ladderChallenge.ts";
import { type DailyResult, isBetter } from "../../core/ladderDaily.ts";
import { t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { ladderHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { battleSheet, resultText } from "./battleSheet.ts";

const header = (story: StoryPack, def: LadderDef, ...more: HTMLElement[]) =>
  el(
    "header",
    { class: "setup-header" },
    el("a", { class: "button", attrs: { href: ladderHash(story.id, def.id) } }, t("ladder.back")),
    el("h1", {}, t("challenge.title")),
    ...more,
  );

/** The address says nothing that this version knows. */
export const brokenChallenge = (story: StoryPack, def: LadderDef): HTMLElement =>
  el(
    "div",
    { class: "setup-screen" },
    header(story, def),
    el("p", { attrs: { role: "alert" } }, t("challenge.broken")),
  );

export function challengeScreen(
  story: StoryPack,
  def: LadderDef,
  {
    challenge: { choice, result, same },
    battle,
    own,
  }: {
    readonly challenge: Challenge & { readonly same: boolean };
    readonly battle: BattleState;
    /** The best so far. */
    readonly own: DailyResult | null;
  },
  picture: UnitPicture,
  { onStart, share }: { readonly onStart: () => void; readonly share: (result: DailyResult) => HTMLElement },
): HTMLElement {
  const verdict = (mine: DailyResult) =>
    t(
      isBetter(mine, result)
        ? "challenge.better"
        : isBetter(result, mine)
          ? "challenge.worse"
          : "challenge.equal",
    );
  return el(
    "div",
    { class: "setup-screen" },
    header(story, def, button(t(own ? "daily.again" : "setup.start"), onStart, "primary")),
    el("p", {}, t("challenge.info")),
    ...(same ? [] : [el("p", {}, t("challenge.version"))]),
    el(
      "div",
      { class: "lesson", attrs: { role: "status" } },
      el("p", {}, el("strong", {}, `${t("challenge.beat")} ${resultText(result)}`)),
      ...(own
        ? [
            el("p", {}, `${t("daily.best")} ${resultText(own)}`),
            el("p", {}, el("strong", {}, verdict(own))),
            share(own),
          ]
        : []),
    ),
    el("p", {}, t("challenge.opponent", { name: opponentName(story, choice.opponent) })),
    ...battleSheet(story, choice, battle, picture),
  );
}
