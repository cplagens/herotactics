// The practice battles of a story as cards, in the order in which they build on each other.
import { storyText, t } from "../i18n/i18n.ts";
import type { BattleDef, StoryPack } from "../story/types.ts";
import { el } from "./el.ts";
import { battleHash, practiceHash, storyHash } from "./route.ts";

export const practiceBattles = ({ battles }: Pick<StoryPack, "battles">): readonly BattleDef[] =>
  battles.filter(({ practice }) => practice);

export const lessonOf = ({ texts }: Pick<StoryPack, "texts">, { id }: BattleDef): string =>
  storyText(texts, `battle.${id}.lesson`);

/** Out of a battle, to where the player chose it. */
export function backLink(story: StoryPack, { practice }: BattleDef): HTMLElement {
  return practice
    ? el("a", { class: "button", attrs: { href: practiceHash(story.id) } }, t("practice.back"))
    : el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("battle.back"));
}

/** Nothing where there is nothing to practise. */
export const practiceLink = (story: StoryPack): HTMLElement[] =>
  practiceBattles(story).length > 0
    ? [el("a", { class: "button", attrs: { href: practiceHash(story.id) } }, t("practice.title"))]
    : [];

export function practiceScreen(story: StoryPack): HTMLElement {
  const card = (def: BattleDef, index: number) =>
    el(
      "a",
      { class: "story-card", attrs: { href: battleHash(story.id, def.id) } },
      el("strong", {}, `${index + 1}. ${storyText(story.texts, `battle.${def.id}`)}`),
      el("span", {}, lessonOf(story, def)),
    );
  return el(
    "div",
    { class: "setup-screen" },
    el(
      "header",
      { class: "setup-header" },
      el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("practice.leave")),
      el("h1", {}, t("practice.title")),
    ),
    el("p", {}, t("practice.intro")),
    el(
      "ol",
      { class: "stories" },
      ...practiceBattles(story).map((def, index) => el("li", {}, card(def, index))),
    ),
  );
}
