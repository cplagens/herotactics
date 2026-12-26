// The battle of the day: who meets whom and where, what the own best result is, and a text to challenge friends with.
import { type DailyRecord, type DailyResult, dailyChoice, starsOf } from "../../core/ladderDaily.ts";
import { unitsOf } from "../../core/ladderFree.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { dailyHash, ladderHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { lawText, placeInfo } from "./placeInfo.ts";

/** Beside the free battles. Nothing if the story has none, for they are what it is made of. */
export const dailyLink = (story: StoryPack, def: LadderDef): HTMLElement[] =>
  def.free
    ? [el("a", { class: "button", attrs: { href: dailyHash(story.id, def.id) } }, t("daily.title"))]
    : [];

export function dailyScreen(
  story: StoryPack,
  def: LadderDef,
  { record, day, date }: { readonly record: DailyRecord; readonly day: number; readonly date: string },
  picture: UnitPicture,
  { onStart, share }: { readonly onStart: () => void; readonly share: (text: string) => HTMLElement },
): HTMLElement {
  const choice = dailyChoice(def, day);
  const text = (key: string) => storyText(story.texts, key);
  const place = text(`map.${choice.place}`);
  const names = { own: text(`faction.${choice.own}`), other: text(`faction.${choice.other}`), place };
  const size = def.free?.find(({ id }) => id === choice.size);
  const army = (title: string, faction: string) => {
    const counts = new Map<string, number>();
    for (const unit of size ? unitsOf(story, def, faction, size) : [])
      counts.set(unit, (counts.get(unit) ?? 0) + 1);
    return el(
      "section",
      {},
      el("h2", {}, title),
      el(
        "ul",
        { class: "foes" },
        ...[...counts].map(([unit, count]) =>
          el(
            "li",
            {},
            ...[picture(unit, faction)].flatMap((canvas) => canvas ?? []),
            el("span", {}, count > 1 ? `${count} × ${unitName(story, unit)}` : unitName(story, unit)),
          ),
        ),
      ),
    );
  };
  const { best, tries, streak } = record;
  return el(
    "div",
    { class: "setup-screen" },
    el(
      "header",
      { class: "setup-header" },
      el("a", { class: "button", attrs: { href: ladderHash(story.id, def.id) } }, t("ladder.back")),
      el("h1", {}, t("daily.title")),
      button(t(tries > 0 ? "daily.again" : "setup.start"), onStart, "primary"),
    ),
    el("p", {}, el("strong", {}, date), ` · ${t("daily.info")}`),
    ...(best
      ? [
          el(
            "div",
            { class: "lesson", attrs: { role: "status" } },
            el("p", {}, el("strong", {}, `${t("daily.best")} ${resultText(best)}`)),
            el(
              "p",
              {},
              t("daily.tries", { tries }),
              ...(streak > 0 ? [` · ${t("daily.streak", { streak })}`] : []),
            ),
            share(t("daily.challenge", { date, ...names, result: resultText(best) })),
          ),
        ]
      : streak > 0
        ? [el("p", {}, el("strong", {}, t("daily.keep", { streak })))]
        : []),
    el("p", {}, t("ladder.place", { map: place })),
    ...(choice.law ? [el("p", {}, lawText(story, choice.law))] : []),
    ...placeInfo(story, choice.place).map((line) => el("p", {}, line)),
    army(t("daily.own", names), choice.own),
    army(t("daily.other", names), choice.other),
  );
}

/** "★★☆ Sieg in Runde 6, 4 von 6 stehen noch, 55 % Leben" */
function resultText(result: DailyResult): string {
  const stars = starsOf(result);
  const { won, ...values } = result;
  return `${"★".repeat(stars)}${"☆".repeat(3 - stars)} ${t(won ? "daily.won" : "daily.lost", values)}`;
}
