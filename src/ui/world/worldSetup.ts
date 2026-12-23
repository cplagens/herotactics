// Before a game on the world map: whom to lead, and how strong the AI is, on the map and in battles.
import { DIFFICULTIES, type Difficulty, type FactionId } from "../../core/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack, WorldDef } from "../../story/types.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { storyHash } from "../route.ts";

export type WorldChoice = {
  readonly faction: FactionId;
  /** In battles. */
  readonly level: Difficulty;
  /** On the world map. */
  readonly rivals: Difficulty;
};

export const levelFrom = (stored: string | null): Difficulty =>
  DIFFICULTIES.find((level) => level === stored) ?? "normal";

export function worldSetup(
  story: StoryPack,
  world: WorldDef,
  chosen: Pick<WorldChoice, "level" | "rivals">,
  onStart: (choice: WorldChoice) => void,
): HTMLElement {
  let choice: WorldChoice = { faction: world.starts[0]?.faction ?? "", ...chosen };
  const factions = world.starts.map(({ faction }) => ({
    value: faction,
    title: storyText(story.texts, `faction.${faction}`),
    text: storyText(story.texts, `faction.${faction}.intro`),
  }));
  const levelsWith = (info: "opponentInfo" | "rivalInfo") =>
    DIFFICULTIES.map((value) => ({
      value,
      title: opponentName(story, value),
      text: t(`${info}.${value}`),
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
    choiceCards("rivals", t("world.rivals"), levelsWith("rivalInfo"), chosen.rivals, (rivals) => {
      choice = { ...choice, rivals };
    }),
    choiceCards("level", t("world.level"), levelsWith("opponentInfo"), chosen.level, (level) => {
      choice = { ...choice, level };
    }),
  );
}
