// Before a battle: how strong the AI is, or whether a second person plays the other side.
import { DIFFICULTIES, type Difficulty } from "../../core/state.ts";
import { language, storyText, t } from "../../i18n/i18n.ts";
import type { BattleDef, StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { backLink, lessonOf } from "../practiceScreen.ts";

/** Who plays the defenders: the AI at one of its levels, or a second person on this device. */
export type Opponent = Difficulty | "human";
const OPPONENTS: readonly Opponent[] = [...DIFFICULTIES, "human"];

export const opponentFrom = (stored: string | null): Opponent =>
  OPPONENTS.find((opponent) => opponent === stored) ?? "normal";

/** The name the story gives this level, otherwise a plain one. */
export function opponentName({ texts }: Pick<StoryPack, "texts">, opponent: Opponent): string {
  const key = `difficulty.${opponent}`;
  const own = texts[language()]?.[key] ?? texts.en?.[key];
  return own ?? t(`opponent.${opponent}`);
}

export function setupScreen(
  story: StoryPack,
  def: BattleDef,
  chosen: Opponent,
  onStart: (opponent: Opponent) => void,
): HTMLElement {
  const { id, attacker, defender } = def;
  let opponent = chosen;
  const faction = (side: BattleDef["attacker"]) => storyText(story.texts, `faction.${side.faction}`);
  const choice = (value: Opponent) =>
    el(
      "label",
      { class: "opponent" },
      el("input", {
        attrs: { type: "radio", name: "opponent", value, checked: value === chosen },
        on: {
          change: () => {
            opponent = value;
          },
        },
      }),
      el(
        "span",
        {},
        el("strong", {}, opponentName(story, value)),
        el("span", { class: "muted" }, t(`opponentInfo.${value}`)),
      ),
    );
  return el(
    "form",
    {
      class: "setup-screen",
      on: {
        submit: (event) => {
          event.preventDefault();
          onStart(opponent);
        },
      },
    },
    el(
      "header",
      { class: "setup-header" },
      backLink(story, def),
      el("h1", {}, storyText(story.texts, `battle.${id}`)),
      el("button", { class: "button primary", attrs: { type: "submit" } }, t("setup.start")),
    ),
    ...(def.practice ? [el("p", { class: "lesson" }, lessonOf(story, def))] : []),
    el("p", {}, t("setup.sides", { own: faction(attacker), other: faction(defender) })),
    el("fieldset", { class: "opponents" }, el("legend", {}, t("setup.opponent")), ...OPPONENTS.map(choice)),
  );
}
