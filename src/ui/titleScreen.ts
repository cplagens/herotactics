// Start screen: choose a story and the language. Each story shows itself in its own colours and font.
import { chooseLanguage, LANGUAGES, type Language, language, localized, t } from "../i18n/i18n.ts";
import type { StoryIndexEntry } from "../story/types.ts";
import { el } from "./el.ts";
import { storyHash } from "./route.ts";
import { themeVars } from "./theme.ts";

export type TitleOptions = {
  readonly stories: readonly StoryIndexEntry[];
  readonly onLanguage: (language: Language) => void;
  readonly onUpdate: () => void;
  /** The version that is running. */
  readonly release: string;
  /** Whether readings lie over the screen. */
  readonly meter: boolean;
  readonly onMeter: (shown: boolean) => void;
  readonly recommend: HTMLElement;
};

export type TitleScreen = {
  readonly element: HTMLElement;
  readonly showOffline: (storyId: string) => void;
  /** Null: there is none. */
  readonly showUpdate: (next: NextVersion | null) => void;
};

/** `ready`: complete, otherwise still loading. */
type NextVersion = { readonly ready: boolean; readonly release: string | null };

export function titleScreen({
  stories,
  onLanguage,
  onUpdate,
  release,
  meter,
  onMeter,
  recommend,
}: TitleOptions): TitleScreen {
  // Empty at first: a live region announces only what appears in it later
  const update = el("div", { class: "update", attrs: { role: "status" } });
  const news = el("p");
  const change = el(
    "button",
    { class: "button", attrs: { type: "button" }, on: { click: onUpdate } },
    t("title.updateNow"),
  );
  const cards = new Map(stories.map((story) => [story.id, storyCard(story)]));
  const element = el(
    "div",
    { class: "title-screen" },
    el(
      "header",
      { class: "title-header" },
      el("div", {}, el("h1", {}, "Herotactics"), el("p", { class: "tagline" }, t("title.tagline"))),
      languageChoice(onLanguage),
    ),
    update,
    ...(stories.length > 1 ? [el("h2", {}, t("title.stories"))] : []),
    el("ul", { class: "stories" }, ...[...cards.values()].map((card) => el("li", {}, card.element))),
    recommend,
    meterChoice(meter, onMeter),
    el("p", { class: "muted" }, t("title.version", { version: release })),
  );
  return {
    element,
    showOffline: (storyId) => cards.get(storyId)?.showOffline(),
    showUpdate(next) {
      if (!next) return update.replaceChildren();
      const version = next.release;
      const text = version
        ? t(next.ready ? "title.updateTo" : "title.loadingVersion", { version })
        : t(next.ready ? "title.update" : "title.loadingUpdate");
      if (news.textContent !== text) news.textContent = text;
      if (!news.isConnected) update.append(news);
      if (next.ready && !change.isConnected) update.append(change);
    },
  };
}

// One link around everything: the whole card is the touch target
function storyCard({ id, name, intro, theme }: StoryIndexEntry) {
  const offline = el("span", { class: "muted" });
  const element = el(
    "a",
    { class: "story-card", vars: themeVars(theme), attrs: { href: storyHash(id) } },
    el("strong", { class: "story-name" }, localized(name) ?? id),
    el("span", { class: "story-intro" }, localized(intro) ?? ""),
    el("span", { class: "story-start" }, el("span", { class: "button primary" }, t("title.play")), offline),
  );
  return {
    element,
    showOffline() {
      offline.textContent = t("title.offline");
    },
  };
}

function meterChoice(shown: boolean, onMeter: (shown: boolean) => void): HTMLElement {
  const box: HTMLInputElement = el("input", {
    attrs: { type: "checkbox", checked: shown },
    on: { change: () => onMeter(box.checked) },
  });
  return el("label", { class: "language muted" }, box, t("title.meter"));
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
