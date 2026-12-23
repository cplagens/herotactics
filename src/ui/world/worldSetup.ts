// Before a game on the world map: whom to lead, and how strong the AI is, on the map and in battles.
import { DIFFICULTIES, type Difficulty, type FactionId } from "../../core/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack, WorldDef } from "../../story/types.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { choiceCards, tickCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { storyHash } from "../route.ts";

export type WorldChoice = {
  readonly faction: FactionId;
  /** Played by other people on this device. */
  readonly others: readonly FactionId[];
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
  let choice: WorldChoice = { faction: world.starts[0]?.faction ?? "", others: [], ...chosen };
  const factions = world.starts.map(({ faction }) => ({
    value: faction,
    title: storyText(story.texts, `faction.${faction}`),
    text: storyText(story.texts, `faction.${faction}.intro`),
  }));
  const together = el("div");
  /** Everyone else, each a box to tick. */
  const showOthers = () => {
    const cards = factions.filter(({ value }) => value !== choice.faction);
    together.replaceChildren(
      ...(cards.length > 0
        ? [
            tickCards(
              "others",
              t("world.others"),
              cards.map(({ value, title }) => ({ value, title, text: t("world.othersInfo") })),
              choice.others,
              (others) => {
                choice = { ...choice, others };
              },
            ),
          ]
        : []),
    );
  };
  showOthers();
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
      choice = { ...choice, faction, others: choice.others.filter((one) => one !== faction) };
      showOthers();
    }),
    together,
    choiceCards("rivals", t("world.rivals"), levelsWith("rivalInfo"), chosen.rivals, (rivals) => {
      choice = { ...choice, rivals };
    }),
    choiceCards("level", t("world.level"), levelsWith("opponentInfo"), chosen.level, (level) => {
      choice = { ...choice, level };
    }),
  );
}
