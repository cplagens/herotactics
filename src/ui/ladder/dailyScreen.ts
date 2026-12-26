// The battle of the day: who meets whom and where, what the own best result is, and a text to challenge friends with.
import { type DailyRecord, dailyBattle, dailyChoice } from "../../core/ladderDaily.ts";
import { t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { dailyHash, ladderHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { battleSheet, namesOf, resultText } from "./battleSheet.ts";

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
  const choice = dailyChoice(story, def, day);
  const { battle } = dailyBattle(story, def, day);
  if (!battle) throw new Error("There is no battle of the day");
  const names = namesOf(story, battle, choice.place);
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
    ...battleSheet(story, choice, battle, picture),
  );
}
