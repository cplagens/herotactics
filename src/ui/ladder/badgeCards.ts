// Badges of a ladder: what one has, and what else would be possible.
import type { Badges } from "../../core/ladderBadges.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { BadgeDef, LadderDef, StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";

/** What has to be done, in one sentence. */
export function goalText({ goal }: BadgeDef): string {
  switch (goal.of) {
    case "chasm":
    case "blast":
    case "lever":
    case "ground":
    case "routed":
      return t(goal.count === 1 && goal.of === "chasm" ? "badge.chasmOne" : `badge.${goal.of}`, goal);
    case "leader":
    case "rival":
    case "circle":
      return t(`badge.${goal.of}`);
    case "unhurt":
      return t("badge.unhurt", goal);
    case "fast":
      return t("badge.fast", goal);
    case "outnumbered":
      return t("badge.outnumbered", goal);
    case "finish":
      return goal.division === 0
        ? t("badge.finishSeries")
        : t("badge.finishDivision", { number: goal.division });
  }
}

const nameOf = (story: StoryPack, { id }: BadgeDef) => storyText(story.texts, `badge.${id}`);

const line = (story: StoryPack, badge: BadgeDef, has: boolean) =>
  el(
    "li",
    { class: has ? "badge has" : "badge" },
    // Not only by colour
    el("span", { class: "medal", attrs: { "aria-hidden": "true" } }, has ? "★" : ""),
    el(
      "span",
      {},
      el("strong", {}, nameOf(story, badge)),
      ...(has ? [el("span", { class: "visually-hidden" }, ` (${t("badge.has")})`)] : []),
      el("br"),
      el("span", { class: "muted" }, goalText(badge)),
    ),
  );

/** Folded, because it is there to look something up. Nothing in a ladder without badges. */
export function badgeSection(story: StoryPack, { badges = [] }: LadderDef, has: Badges): HTMLElement[] {
  if (badges.length === 0) return [];
  const mine = badges.filter(({ id }) => Object.hasOwn(has, id));
  const others = badges.filter((badge) => !mine.includes(badge));
  return [
    el(
      "details",
      { class: "more-armies" },
      el("summary", {}, el("strong", {}, t("badge.title", { count: mine.length, all: badges.length }))),
      el(
        "ul",
        { class: "badges" },
        ...mine.map((badge) => line(story, badge, true)),
        ...others.map((badge) => line(story, badge, false)),
      ),
    ),
  ];
}

/** Right after the battle that has brought them. */
export const freshBadges = (story: StoryPack, badges: readonly BadgeDef[]): HTMLElement[] =>
  badges.length === 0
    ? []
    : [
        el(
          "section",
          { class: "unlocked" },
          el("h2", {}, t(badges.length === 1 ? "badge.freshOne" : "badge.fresh")),
          el("ul", { class: "badges" }, ...badges.map((badge) => line(story, badge, true))),
        ),
      ];
