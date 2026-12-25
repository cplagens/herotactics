// Between two battles of a ladder: what the last one has brought, the army, who can join or rise, and whom to meet next.
import {
  challengesOf,
  foeOf,
  foesOf,
  type LadderReport,
  type LadderState,
  recruitsOf,
  rewardOf,
  risesOf,
  rosterOf,
  stepOf,
} from "../../core/ladder.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { button } from "../button.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { fightHash } from "../route.ts";
import { amountsText } from "../world/worldEventText.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { ladderBack, victoriesText } from "./ladderSetup.ts";
import { priced, squadCard, unitCard } from "./unitCards.ts";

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
    readonly onRise: (id: string, unit: string) => void;
    readonly onChallenge: (id: string) => void;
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
    step && state.squads.length > 0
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
    ...(step ? [el("p", { class: "ladder-purse" }, purseText(story, def, state))] : []),
    ...(news ? [reportOf(story, news.report, state)] : []),
    ...(news && news.unlocked.length > 0
      ? [
          section(
            t("ladder.unlocked"),
            news.unlocked.map((unit) => unitCard(story, unit, state.faction, picture)),
            "unlocked",
          ),
        ]
      : []),
    ...(state.squads.length > 0
      ? [
          section(
            t("ladder.army", { count: state.squads.length, limit: def.limit }),
            state.squads.map((squad) => squadCard(story, state, squad, picture, on.onRise)),
          ),
        ]
      : []),
    ...(recruits.length > 0
      ? [
          section(
            t(state.squads.length === 0 ? "ladder.joinsFirst" : "ladder.joins"),
            recruits.map((unit) => {
              const label = t("ladder.joinLabel", { unit: unitName(story, unit) });
              const join = priced(story, state, unit, t("ladder.join"), label, () => on.onRecruit(unit));
              return unitCard(story, unit, state.faction, picture, { below: [join] });
            }),
          ),
        ]
      : []),
    ...(step ? [foes(story, def, state, step.map, picture, on.onChallenge)] : []),
    ...locked(def, state, victories, picture),
    el("div", {}, restart(state, on.onRestart)),
  );
}

const section = (title: string, cards: readonly Node[], name = ""): HTMLElement =>
  el("section", { class: name }, el("h2", {}, title), el("div", { class: "city-cards" }, ...cards));

/** "Gems: 5", also when there are none. */
const purseText = ({ texts }: StoryPack, { start }: LadderDef, { purse }: LadderState): string =>
  Object.entries({ ...Object.fromEntries(Object.keys(start).map((id) => [id, 0])), ...purse })
    .map(([id, amount]) => t("ladder.purse", { name: storyText(texts, `resource.${id}`), amount }))
    .join(" · ");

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

/** Each kind once, with how many of it there are. */
function foes(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  map: string,
  picture: UnitPicture,
  onChallenge: (id: string) => void,
): HTMLElement {
  const challenges = challengesOf(def, state).map(({ id, raised }) => {
    const reward = t("ladder.reward", { reward: amountsText(story, rewardOf(def, state, id)) });
    const title = storyText(story.texts, `challenge.${id}`);
    return { value: id, title, text: raised > 0 ? `${t("ladder.raised")} ${reward}` : reward };
  });
  const faction = foeOf(def, state);
  const counts = new Map<string, number>();
  for (const unit of foesOf(story, def, state)) counts.set(unit, (counts.get(unit) ?? 0) + 1);
  return el(
    "section",
    {},
    el("h2", {}, t("ladder.foes", { faction: storyText(story.texts, `faction.${faction}`) })),
    el("p", { class: "muted" }, t("ladder.place", { map: storyText(story.texts, `map.${map}`) })),
    ...(challenges.length > 1
      ? [choiceCards("challenge", t("ladder.challenge"), challenges, state.challenge, onChallenge)]
      : []),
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

function reportOf(story: StoryPack, { won, earned, squads }: LadderReport, state: LadderState): HTMLElement {
  // Not those that have risen since
  const waits = (id: string) =>
    state.squads.some((squad) => squad.id === id && risesOf(story, squad).length > 0);
  const lines = [
    amountsText(story, earned, true),
    ...squads.flatMap(({ id, unit, ready }) =>
      ready && waits(id) ? [t("ladder.canRise", { unit: unitName(story, unit) })] : [],
    ),
  ].filter(Boolean);
  return el(
    "div",
    { class: "lesson", attrs: { role: "status" } },
    el("p", {}, t(won ? "ladder.won" : "ladder.lost")),
    ...lines.map((text) => el("p", {}, el("strong", {}, text))),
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
