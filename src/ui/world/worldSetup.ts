// Before a game on the world map: whom to lead, and how strong the AI is, on the map and in battles.
import { findRecipe } from "../../core/rules.ts";
import { DIFFICULTIES, type Difficulty, type FactionId } from "../../core/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { TimeLimit } from "../../session/turnClock.ts";
import type { StoryPack, WorldDef, WorldRecipeDef } from "../../story/types.ts";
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
  /** For each turn of a person. */
  readonly clock: TimeLimit;
  /** The number of the map, null if it is not drawn for the game. */
  readonly map: number | null;
};

/** Short enough to tell someone else. */
const MAPS = 9999;

export const levelFrom = (stored: string | null): Difficulty =>
  DIFFICULTIES.find((level) => level === stored) ?? "normal";

export function worldSetup(
  story: StoryPack,
  world: WorldDef | WorldRecipeDef,
  chosen: Pick<WorldChoice, "level" | "rivals" | "clock">,
  /** To choose from for the clock. */
  limits: readonly TimeLimit[],
  onStart: (choice: WorldChoice) => void,
): HTMLElement {
  let choice: WorldChoice = { faction: world.starts[0]?.faction ?? "", others: [], map: null, ...chosen };
  if (findRecipe(story, world.id)) choice = { ...choice, map: 1 + Math.floor(Math.random() * MAPS) };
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
    ...(choice.map === null
      ? []
      : [
          mapNumber(choice.map, (map) => {
            choice = { ...choice, map };
          }),
        ]),
    choiceCards(
      "clock",
      t("clock.question"),
      limits.map((value) => ({
        value,
        title: value === "0" ? t("clock.none") : t("clock.minutes", { minutes: value }),
        text: t(value === "0" ? "clock.noneInfo" : "clock.minutesInfo"),
      })),
      chosen.clock,
      (clock) => {
        choice = { ...choice, clock };
      },
    ),
    choiceCards("rivals", t("world.rivals"), levelsWith("rivalInfo"), chosen.rivals, (rivals) => {
      choice = { ...choice, rivals };
    }),
    choiceCards("level", t("world.level"), levelsWith("opponentInfo"), chosen.level, (level) => {
      choice = { ...choice, level };
    }),
  );
}

/** The browser itself refuses to start the game with anything but a number in range. */
function mapNumber(chosen: number, onChange: (map: number) => void): HTMLElement {
  const input = el("input", {
    attrs: { type: "number", id: "map-number", min: 1, max: MAPS, step: 1, required: true, value: chosen },
    on: { input: () => onChange(input.valueAsNumber) },
  });
  return el(
    "div",
    { class: "map-number" },
    el("label", { attrs: { for: "map-number" } }, t("world.number")),
    input,
    el("span", { class: "muted" }, t("world.numberInfo")),
  );
}
