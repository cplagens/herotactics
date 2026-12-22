// Start screen: choose a story and the language. Each story shows itself in its own colours and font.
import { chooseLanguage, LANGUAGES, type Language, language, localized, t } from "../i18n/i18n.ts";
import type { StoryIndexEntry } from "../story/types.ts";
import { el } from "./el.ts";
import { storyHash } from "./route.ts";
import { themeVars } from "./theme.ts";

export type TitleOptions = {
  readonly stories: readonly StoryIndexEntry[];
  readonly onLanguage: (language: Language) => void;
};

export function titleScreen({ stories, onLanguage }: TitleOptions): HTMLElement {
  return el(
    "div",
    { class: "title-screen" },
    el(
      "header",
      { class: "title-header" },
      el("div", {}, el("h1", {}, "Herotactics"), el("p", { class: "tagline" }, t("title.tagline"))),
      languageChoice(onLanguage),
    ),
    el("h2", {}, t("title.stories")),
    el("ul", { class: "stories" }, ...stories.map((story) => el("li", {}, storyCard(story)))),
  );
}

// One link around everything: the whole card is the touch target
function storyCard({ id, name, intro, theme }: StoryIndexEntry): HTMLElement {
  return el(
    "a",
    { class: "story-card", vars: themeVars(theme), attrs: { href: storyHash(id) } },
    el("strong", { class: "story-name" }, localized(name) ?? id),
    el("span", { class: "story-intro" }, localized(intro) ?? ""),
    el("span", { class: "button primary" }, t("title.play")),
  );
}

function languageChoice(onLanguage: (language: Language) => void): HTMLElement {
  const select = el(
    "select",
    { on: { change: () => onLanguage(chooseLanguage([select.value])) } },
    ...LANGUAGES.map(({ id, name }) =>
      el("option", { attrs: { value: id, lang: id, selected: id === language() } }, name),
    ),
  );
  return el("label", { class: "language" }, t("title.language"), select);
}
