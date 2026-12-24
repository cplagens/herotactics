// Before a ladder: whom to lead, and how strong the AI is.
import { DIFFICULTIES, type Difficulty, type FactionId } from "../../core/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { storyHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";

export type LadderChoice = { readonly faction: FactionId; readonly level: Difficulty };

/** A story that is nothing but a ladder has no screen of its own to go back to. */
export const ladderOnly = ({ worlds, recipes, battles, ladders = [] }: StoryPack): LadderDef | null =>
  (worlds.length + recipes.length + battles.length === 0 && ladders[0]) || null;

export const ladderBack = (story: StoryPack): HTMLElement =>
  ladderOnly(story)
    ? el("a", { class: "button", attrs: { href: "#" } }, t("map.back"))
    : el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("battle.back"));

export function ladderSetup(
  story: StoryPack,
  def: LadderDef,
  chosen: Difficulty,
  picture: UnitPicture,
  onStart: (choice: LadderChoice) => void,
): HTMLElement {
  const factions = Object.entries(def.armies).map(([faction, units]) => ({
    value: faction,
    title: storyText(story.texts, `faction.${faction}`),
    text: storyText(story.texts, `faction.${faction}.intro`),
    pictures: units.flatMap((unit) => picture(unit, faction) ?? []),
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
    choiceCards("faction", t("ladder.faction"), factions, choice.faction, (faction) => {
      choice = { ...choice, faction };
    }),
    choiceCards("level", t("ladder.level"), levels, chosen, (level) => {
      choice = { ...choice, level };
    }),
  );
}
