// Earlier armies: how far they got, and who was the best in them. Stands where a new one begins, as something to beat.
import { farthestOf, type PastArmy } from "../../core/ladderChronicle.ts";
import { nameOf } from "../../core/ladderDeeds.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { el } from "../el.ts";
import type { UnitPicture } from "../world/worldInfo.ts";

/** So many are shown at once, the rest unfolds. */
const FIRST = 3;

/** "Liga 2, 3 Siege", in the series only the victories. */
const placeText = ({ division, won }: PastArmy): string =>
  division > 0 ? t("chronicle.division", { number: division, won }) : t("chronicle.series", { won });

/** For the card of a faction: what to beat. */
export function farthestText(chronicle: readonly PastArmy[], faction: string): string[] {
  const army = farthestOf(chronicle, faction);
  return army ? [t("chronicle.farthest", { place: placeText(army) })] : [];
}

/** `dateOf`: how a day is written. Nothing before the first army has gone. */
export function chronicleSection(
  story: StoryPack,
  def: LadderDef,
  chronicle: readonly PastArmy[],
  picture: UnitPicture,
  dateOf: (day: number) => string,
): HTMLElement[] {
  if (chronicle.length === 0) return [];
  const card = (army: PastArmy) => {
    const { faction, difficulty, day, heroes } = army;
    const lines = heroes.map(({ unit, name, deeds }) => {
      const kind = unitName(story, unit);
      const called = nameOf(def, army, name === undefined ? {} : { name });
      const who = called === null ? kind : t("ladder.called", { name: called, unit: kind });
      return el("span", {}, `${who}: ${t("ladder.deeds", deeds)}`);
    });
    const [best] = heroes;
    return el(
      "div",
      { class: "city-card unit-card" },
      ...[best ? picture(best.unit, faction) : null].flatMap((canvas) => canvas ?? []),
      el(
        "div",
        { class: "city-text" },
        el("strong", {}, `${storyText(story.texts, `faction.${faction}`)}: ${placeText(army)}`),
        el("span", { class: "muted" }, `${dateOf(day)} · ${opponentName(story, difficulty)}`),
        ...lines,
      ),
    );
  };
  const cards = (armies: readonly PastArmy[]) => el("div", { class: "city-cards" }, ...armies.map(card));
  const more = chronicle.slice(FIRST);
  return [
    el(
      "section",
      {},
      el("h2", {}, t("chronicle.title")),
      cards(chronicle.slice(0, FIRST)),
      ...(more.length > 0
        ? [
            el(
              "details",
              { class: "more-armies" },
              el("summary", {}, t("chronicle.more", { count: more.length })),
              cards(more),
            ),
          ]
        : []),
    ),
  ];
}
