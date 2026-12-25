// Between two battles of a ladder: what the last one has brought, who joins, whom to meet next, and the army.
import {
  foeOf,
  foesOf,
  type LadderReport,
  type LadderSquad,
  type LadderState,
  recruitsOf,
  rosterOf,
  stepOf,
} from "../../core/ladder.ts";
import { unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { skillTexts, unitFacts } from "../battle/squadText.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { fightHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { ladderBack, victoriesText } from "./ladderSetup.ts";

export type LadderNews = {
  /** What the last battle has brought. */
  readonly news: { readonly report: LadderReport; readonly unlocked: readonly string[] } | null;
  /** Battles won in all games. */
  readonly victories: number;
};

export function campScreen(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  { news, victories }: LadderNews,
  picture: UnitPicture,
  on: {
    readonly onRecruit: (unit: string) => void;
    readonly onRestart: () => void;
    /** For the end, when everything is won. */
    readonly recommend: () => HTMLElement;
  },
): HTMLElement {
  const step = stepOf(def, state);
  const recruits = recruitsOf(def, state, victories);
  const all = def.steps.length;
  const now = Math.min(state.won + 1, all);
  const fight =
    step && recruits.length === 0
      ? [
          el(
            "a",
            { class: "button primary", attrs: { href: fightHash(story.id, def.id) } },
            t("ladder.fight"),
          ),
        ]
      : [];
  return el(
    "div",
    { class: "setup-screen" },
    el(
      "header",
      { class: "setup-header" },
      ladderBack(story),
      el("h1", {}, storyText(story.texts, `ladder.${def.id}`)),
      ...fight,
    ),
    el(
      "div",
      { class: "ladder-progress" },
      el("strong", {}, step ? t("ladder.battle", { now, all }) : t("ladder.finished")),
      el("progress", {
        attrs: { max: all, value: state.won, "aria-label": t("ladder.battle", { now, all }) },
      }),
    ),
    ...(step ? [] : [el("p", {}, t("ladder.finishedInfo")), on.recommend()]),
    ...(news ? [reportOf(story, news.report)] : []),
    ...(news && news.unlocked.length > 0
      ? [
          section(
            t("ladder.unlocked"),
            news.unlocked.map((unit) => unitCard(story, unit, state.faction, picture, [], [])),
            "unlocked",
          ),
        ]
      : []),
    ...(recruits.length > 0
      ? [
          section(
            t(state.squads.length === 0 ? "ladder.joinsFirst" : "ladder.joins"),
            recruits.map((unit) => {
              const join = button(t("ladder.join"), () => on.onRecruit(unit), "primary");
              join.setAttribute("aria-label", t("ladder.joinLabel", { unit: unitName(story, unit) }));
              return unitCard(story, unit, state.faction, picture, [], [join]);
            }),
          ),
        ]
      : []),
    ...(step ? [foes(story, def, state, step.map, picture)] : []),
    ...(state.squads.length > 0
      ? [
          section(
            t("ladder.army", { count: state.squads.length }),
            state.squads.map((squad) =>
              unitCard(story, squad.unit, state.faction, picture, [experienceOf(story, squad)], []),
            ),
          ),
        ]
      : []),
    ...locked(def, state, victories, picture),
    el("div", {}, restart(state, on.onRestart)),
  );
}

const section = (title: string, cards: readonly Node[], name = ""): HTMLElement =>
  el("section", { class: name }, el("h2", {}, title), el("div", { class: "city-cards" }, ...cards));

/** Only outlines: what it is, is a surprise. */
function locked(
  def: LadderDef,
  { faction }: LadderState,
  victories: number,
  picture: UnitPicture,
): HTMLElement[] {
  const cards = rosterOf(def, faction, victories).locked.map(({ unit, wins }) =>
    el(
      "li",
      {},
      ...[picture(unit, faction)].flatMap((canvas) => canvas ?? []),
      el("span", {}, t("ladder.unlockAt", { wins })),
    ),
  );
  if (cards.length === 0) return [];
  return [
    el(
      "section",
      {},
      el("h2", {}, t("ladder.locked")),
      el("p", { class: "muted" }, victoriesText(def, victories)),
      el("ul", { class: "foes locked" }, ...cards),
    ),
  ];
}

function unitCard(
  story: StoryPack,
  unit: string,
  faction: string,
  picture: UnitPicture,
  more: readonly string[],
  actions: readonly HTMLElement[],
): HTMLElement {
  return el(
    "div",
    { class: "city-card unit-card" },
    ...[picture(unit, faction)].flatMap((canvas) => canvas ?? []),
    el(
      "div",
      { class: "city-text" },
      el("strong", {}, unitName(story, unit)),
      ...more.map((text) => el("span", {}, text)),
      el("span", { class: "muted" }, unitFacts(story, unit).join(" · ")),
      ...skillTexts(story, unit).map((text) => el("span", {}, text)),
    ),
    ...actions,
  );
}

function experienceOf(story: StoryPack, { unit, experience }: LadderSquad): string {
  const { evolves } = unitDef(story, unit);
  return evolves ? t("ladder.experience", { experience, needed: evolves.experience }) : t("ladder.highest");
}

/** Each kind once, with how many of it there are. */
function foes(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  map: string,
  picture: UnitPicture,
): HTMLElement {
  const faction = foeOf(def, state);
  const counts = new Map<string, number>();
  for (const unit of foesOf(story, def, state)) counts.set(unit, (counts.get(unit) ?? 0) + 1);
  return el(
    "section",
    {},
    el("h2", {}, t("ladder.foes", { faction: storyText(story.texts, `faction.${faction}`) })),
    el("p", { class: "muted" }, t("ladder.place", { map: storyText(story.texts, `map.${map}`) })),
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
}

function reportOf(story: StoryPack, { won, squads }: LadderReport): HTMLElement {
  const rose = squads.flatMap(({ unit, rose: to }) =>
    to ? [t("ladder.rose", { unit: unitName(story, unit), to: unitName(story, to) })] : [],
  );
  return el(
    "div",
    { class: "lesson", attrs: { role: "status" } },
    el("p", {}, t(won ? "ladder.won" : "ladder.lost")),
    ...rose.map((text) => el("p", {}, el("strong", {}, text))),
  );
}

/** Asks once more, unless there is nothing to lose. */
function restart({ squads, won }: LadderState, onRestart: () => void): HTMLElement {
  let sure = squads.length === 0 || won === 0;
  const again = button(t("ladder.again"), () => {
    if (sure) return onRestart();
    sure = true;
    again.textContent = t("ladder.sure");
  });
  return again;
}
