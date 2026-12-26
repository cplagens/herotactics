// Before a ladder: whom to lead, and how strong the AI is.
import { rosterOf } from "../../core/ladder.ts";
import type { Badges } from "../../core/ladderBadges.ts";
import type { PastArmy } from "../../core/ladderChronicle.ts";
import { DIFFICULTIES, type Difficulty, type FactionId } from "../../core/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { openBattles, practiceLink, puzzlesLink } from "../practiceScreen.ts";
import { freeHash, storyHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { badgeSection } from "./badgeCards.ts";
import { chronicleSection, farthestText } from "./chronicle.ts";
import { dailyLink } from "./dailyScreen.ts";
import { freeLink } from "./freeSetup.ts";
import { onslaughtLink } from "./onslaughtScreen.ts";

export type LadderChoice = { readonly faction: FactionId; readonly level: Difficulty };

/** A story that is nothing but a ladder, perhaps with something to practise, has no screen of its own to go back to. */
export const ladderOnly = ({ worlds, recipes, battles, ladders = [] }: StoryPack): LadderDef | null =>
  (worlds.length + recipes.length + openBattles({ battles }).length === 0 && ladders[0]) || null;

export const ladderBack = (story: StoryPack): HTMLElement =>
  ladderOnly(story)
    ? el("a", { class: "button", attrs: { href: "#" } }, t("map.back"))
    : el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("battle.back"));

/** How many battles are won, and when the next units come. */
export function victoriesText(def: LadderDef, victories: number): string {
  const next = Math.min(...(def.unlocks ?? []).map(({ wins }) => wins).filter((wins) => wins > victories));
  const won = t("ladder.victories", { count: victories });
  return Number.isFinite(next) ? `${won} · ${t("ladder.nextUnlock", { wins: next })}` : won;
}

export function ladderSetup(
  story: StoryPack,
  def: LadderDef,
  chosen: Difficulty,
  {
    victories,
    chronicle,
    badges,
    dateOf,
  }: {
    /** Over all games. */
    readonly victories: number;
    readonly chronicle: readonly PastArmy[];
    readonly badges: Badges;
    /** How a day is written. */
    readonly dateOf: (day: number) => string;
  },
  picture: UnitPicture,
  onStart: (choice: LadderChoice) => void,
): HTMLElement {
  const factions = Object.keys(def.armies).map((faction) => ({
    value: faction,
    title: storyText(story.texts, `faction.${faction}`),
    text: [storyText(story.texts, `faction.${faction}.intro`), ...farthestText(chronicle, faction)].join(" "),
    pictures: rosterOf(def, faction, victories).open.flatMap((unit) => picture(unit, faction) ?? []),
  }));
  let choice: LadderChoice = { faction: factions[0]?.value ?? "", level: chosen };
  const levels = DIFFICULTIES.map((value) => ({
    value,
    title: opponentName(story, value),
    text: t(`opponentInfo.${value}`),
  }));
  return el(
    "form",
    {
      class: "setup-screen",
      on: {
        submit: (event) => {
          event.preventDefault();
          onStart(choice);
        },
      },
    },
    el(
      "header",
      { class: "setup-header" },
      ladderBack(story),
      el("h1", {}, storyText(story.texts, `ladder.${def.id}`)),
      el("button", { class: "button primary", attrs: { type: "submit" } }, t("ladder.start")),
    ),
    el("p", {}, storyText(story.texts, "story.intro")),
    el(
      "div",
      { class: "camp-ways" },
      ...dailyLink(story, def),
      ...freeLink(def, freeHash(story.id, def.id)),
      ...onslaughtLink(story, def),
      ...puzzlesLink(story),
      ...practiceLink(story),
    ),
    ...(victories > 0 ? [el("p", { class: "muted" }, victoriesText(def, victories))] : []),
    choiceCards("faction", t("ladder.faction"), factions, choice.faction, (faction) => {
      choice = { ...choice, faction };
    }),
    choiceCards("level", t("ladder.level"), levels, chosen, (level) => {
      choice = { ...choice, level };
    }),
    ...badgeSection(story, def, badges),
    ...chronicleSection(story, def, chronicle, picture, dateOf),
  );
}
