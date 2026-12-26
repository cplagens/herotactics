// The practice battles of a story as cards, in the order in which they build on each other.
import { storyText, t } from "../i18n/i18n.ts";
import type { BattleDef, StoryPack } from "../story/types.ts";
import { el } from "./el.ts";
import { battleHash, practiceHash, puzzlesHash, storyHash } from "./route.ts";

export const practiceBattles = ({ battles }: Pick<StoryPack, "battles">): readonly BattleDef[] =>
  battles.filter(({ practice }) => practice);

export const puzzlesOf = ({ battles }: Pick<StoryPack, "battles">): readonly BattleDef[] =>
  battles.filter(({ puzzle }) => puzzle);

/** Neither to practise nor to solve: a battle that a story shows on its own. */
export const openBattles = ({ battles }: Pick<StoryPack, "battles">): readonly BattleDef[] =>
  battles.filter(({ practice, puzzle }) => !practice && !puzzle);

export const lessonOf = ({ texts }: Pick<StoryPack, "texts">, { id }: BattleDef): string =>
  storyText(texts, `battle.${id}.lesson`);

/** Out of a battle, to where the player chose it. */
export function backLink(story: StoryPack, { practice, puzzle }: BattleDef): HTMLElement {
  if (puzzle) return el("a", { class: "button", attrs: { href: puzzlesHash(story.id) } }, t("puzzles.back"));
  return practice
    ? el("a", { class: "button", attrs: { href: practiceHash(story.id) } }, t("practice.back"))
    : el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("battle.back"));
}

/** Nothing where there is nothing to practise. */
export const practiceLink = (story: StoryPack): HTMLElement[] =>
  practiceBattles(story).length > 0
    ? [el("a", { class: "button", attrs: { href: practiceHash(story.id) } }, t("practice.title"))]
    : [];

export const puzzlesLink = (story: StoryPack): HTMLElement[] =>
  puzzlesOf(story).length > 0
    ? [el("a", { class: "button", attrs: { href: puzzlesHash(story.id) } }, t("puzzles.title"))]
    : [];

export const practiceScreen = (story: StoryPack): HTMLElement =>
  battleList(story, practiceBattles(story), { title: t("practice.title"), intro: t("practice.intro") });

/** All of them are open from the beginning: whoever is stuck tries another one. */
export function puzzlesScreen(story: StoryPack, solved: ReadonlySet<string>): HTMLElement {
  const all = puzzlesOf(story);
  const count = all.filter(({ id }) => solved.has(id)).length;
  const intro = `${t("puzzles.intro")} ${t("puzzles.count", { count, all: all.length })}`;
  return battleList(story, all, { title: t("puzzles.title"), intro }, solved);
}

function battleList(
  story: StoryPack,
  battles: readonly BattleDef[],
  { title, intro }: { readonly title: string; readonly intro: string },
  solved: ReadonlySet<string> = new Set(),
): HTMLElement {
  const card = (def: BattleDef, index: number) =>
    el(
      "a",
      { class: "story-card", attrs: { href: battleHash(story.id, def.id) } },
      el("strong", {}, `${index + 1}. ${storyText(story.texts, `battle.${def.id}`)}`),
      el("span", {}, lessonOf(story, def)),
      ...(solved.has(def.id) ? [el("span", { class: "solved" }, t("puzzles.solved"))] : []),
    );
  return el(
    "div",
    { class: "setup-screen" },
    el(
      "header",
      { class: "setup-header" },
      el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("practice.leave")),
      el("h1", {}, title),
    ),
    el("p", {}, intro),
    el("ol", { class: "stories" }, ...battles.map((def, index) => el("li", {}, card(def, index)))),
  );
}
