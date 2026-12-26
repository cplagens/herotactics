// What the last battle of a ladder has brought, and what comes after the last one of all.
import { canTrain, type LadderReport, type LadderState, risesOf } from "../../core/ladder.ts";
import { lawOf } from "../../core/ladderBattle.ts";
import { t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { amountsText } from "../world/worldEventText.ts";
import { lawText } from "./placeInfo.ts";
import { calledText } from "./unitCards.ts";

/** Everything is won: on with the same army, where there is something to go on to. */
export function finished(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  { onGoOn, recommend }: { readonly onGoOn: () => void; readonly recommend: () => HTMLElement },
): HTMLElement[] {
  if (!def.division) return [el("p", {}, t("ladder.finishedInfo")), recommend()];
  const { division = 0 } = state;
  const law = lawOf(def, { ...state, division: division + 1 });
  const next = { number: division + 1 };
  return [
    el("p", {}, t(division > 0 ? "ladder.divisionWon" : "ladder.divisionOpen", next)),
    ...(law ? [el("p", {}, el("strong", {}, lawText(story, law.id)))] : []),
    button(t("ladder.goOn", next), onGoOn, "primary"),
    recommend(),
  ];
}

function wagerText(story: StoryPack, def: LadderDef, wager: LadderReport["wager"]): string[] {
  const staked = def.wagers?.goals.find(({ id }) => id === wager?.id);
  if (!wager || !staked) return [];
  return [wager.won ? t("wager.won", { prize: amountsText(story, staked.prize, true) }) : t("wager.lost")];
}

export function reportOf(
  story: StoryPack,
  def: LadderDef,
  { won, earned, found, best, squads, wager }: LadderReport,
  state: LadderState,
): HTMLElement {
  // Not those that have risen since
  const waits = (id: string) =>
    state.squads.some((squad) => squad.id === id && risesOf(story, squad).length > 0);
  // By now it may have left, or have another rank
  const called = (id: string, unit: string) => {
    const name = state.squads.find((squad) => squad.id === id)?.name;
    return calledText(story, def, state, { unit, ...(name !== undefined && { name }) });
  };
  const hero = best && squads.find(({ id }) => id === best.id);
  const lines = [
    amountsText(story, earned, true),
    ...(found ? [t("ladder.found", { loot: amountsText(story, found, true) })] : []),
    ...wagerText(story, def, wager),
    ...(hero ? [t("ladder.best", { ...best, name: called(hero.id, hero.unit) })] : []),
    ...(hero && best.leaders > 0 ? [t("ladder.bestLeader", { name: called(hero.id, hero.unit) })] : []),
    ...squads.flatMap(({ id, unit, ready }) =>
      ready && waits(id) ? [t("ladder.canRise", { unit: called(id, unit) })] : [],
    ),
    ...(state.squads.some((squad) => canTrain(story, def, squad)) ? [t("ladder.canTrain")] : []),
  ].filter(Boolean);
  return el(
    "div",
    { class: "lesson", attrs: { role: "status" } },
    el("p", {}, t(won ? "ladder.won" : "ladder.lost")),
    ...lines.map((text) => el("p", {}, el("strong", {}, text))),
  );
}
