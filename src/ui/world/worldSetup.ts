// Before a game on the world map: whom to lead, and how strong the AI is in battles.
import { DIFFICULTIES, type Difficulty, type FactionId } from "../../core/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack, WorldDef } from "../../story/types.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { storyHash } from "../route.ts";

export type WorldChoice = { readonly faction: FactionId; readonly level: Difficulty };

export const levelFrom = (stored: string | null): Difficulty =>
  DIFFICULTIES.find((level) => level === stored) ?? "normal";

export function worldSetup(
  story: StoryPack,
  world: WorldDef,
  chosen: Difficulty,
  onStart: (choice: WorldChoice) => void,
): HTMLElement {
  let choice: WorldChoice = { faction: world.starts[0]?.faction ?? "", level: chosen };
  const factions = world.starts.map(({ faction }) => ({
    value: faction,
    title: storyText(story.texts, `faction.${faction}`),
    text: storyText(story.texts, `faction.${faction}.intro`),
  }));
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
      el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("battle.back")),
      el("h1", {}, storyText(story.texts, `world.${world.id}`)),
      el("button", { class: "button primary", attrs: { type: "submit" } }, t("world.start")),
    ),
    choiceCards("faction", t("world.faction"), factions, choice.faction, (faction) => {
      choice = { ...choice, faction };
    }),
    choiceCards("level", t("world.level"), levels, chosen, (level) => {
      choice = { ...choice, level };
    }),
  );
}
