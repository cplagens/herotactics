// Page of the camp: who can join, what they cost, and who is still to come.
import { costOf, type LadderState, recruitsOf, rosterOf } from "../../core/ladder.ts";
import { t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { el } from "../el.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { victoriesText } from "./ladderSetup.ts";
import { priced, unitCard } from "./unitCards.ts";

export function recruitPage(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  victories: number,
  picture: UnitPicture,
  onRecruit: (unit: string) => void,
): HTMLElement[] {
  const cards = recruitsOf(def, state, victories).map((unit) => {
    const label = t("ladder.joinLabel", { unit: unitName(story, unit) });
    const join = priced(story, state, costOf(story, unit), t("ladder.join"), label, () => onRecruit(unit));
    return unitCard(story, unit, state.faction, picture, { below: [join] });
  });
  const full = state.squads.length >= def.limit;
  return [
    el(
      "section",
      {},
      el("h2", {}, t(state.squads.length === 0 ? "ladder.joinsFirst" : "ladder.joins")),
      ...(state.squads.length > 0
        ? [
            el(
              "p",
              { class: "muted" },
              t(full ? "camp.full" : "camp.places", { count: state.squads.length, limit: def.limit }),
            ),
          ]
        : []),
      el("div", { class: "city-cards" }, ...cards),
    ),
    ...locked(def, state, victories, picture),
  ];
}

/** Only outlines: what it is, is a surprise. */
function locked(
  def: LadderDef,
  { faction }: LadderState,
  victories: number,
  picture: UnitPicture,
): HTMLElement[] {
  const cards = rosterOf(def, faction, victories).locked.map(({ unit, wins }) =>
    el(
      "li",
      {},
      ...[picture(unit, faction)].flatMap((canvas) => canvas ?? []),
      el("span", {}, t("ladder.unlockAt", { wins })),
    ),
  );
  if (cards.length === 0) return [];
  return [
    el(
      "section",
      {},
      el("h2", {}, t("ladder.locked")),
      el("p", { class: "muted" }, victoriesText(def, victories)),
      el("ul", { class: "foes locked" }, ...cards),
    ),
  ];
}
