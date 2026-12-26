// Between two battles of a ladder: a menu with a page for the next battle, the army, whoever can join, what they can carry,
// and everything besides. Purse and battle are always in sight.
import { type LadderReport, type LadderState, stepOf } from "../../core/ladder.ts";
import type { Badges } from "../../core/ladderBadges.ts";
import { offersOf } from "../../core/ladderOffers.ts";
import { stepsOf } from "../../core/ladderWays.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { BadgeDef, LadderDef, StoryPack } from "../../story/types.ts";
import { button, sureButton } from "../button.ts";
import { type Channel, channelRow } from "../channelRow.ts";
import { el } from "../el.ts";
import { withKey } from "../keys.ts";
import { practiceLink, puzzlesLink } from "../practiceScreen.ts";
import { fightHash, freeHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { armyList, type OnSquad, squadPage } from "./armyPage.ts";
import { badgeSection, freshBadges } from "./badgeCards.ts";
import { type CampPage, campMenu } from "./campMenu.ts";
import { finished, reportOf } from "./campReport.ts";
import { dailyLink } from "./dailyScreen.ts";
import { foes } from "./foesSection.ts";
import { freeLink } from "./freeSetup.ts";
import { gearPage, type OnGear } from "./gearCards.ts";
import { ladderBack } from "./ladderSetup.ts";
import { mergeSection, type OnMerge } from "./mergeCards.ts";
import { onslaughtLink } from "./onslaughtScreen.ts";
import { recruitPage } from "./recruitPage.ts";
import { unitCard } from "./unitCards.ts";

export type LadderNews = {
  /** What the last battle has brought. */
  readonly news: {
    readonly report: LadderReport;
    readonly unlocked: readonly string[];
    readonly badges: readonly BadgeDef[];
  } | null;
  /** Battles won in all games. */
  readonly victories: number;
  /** Of this device. */
  readonly badges: Badges;
};

/** What is open. */
export type CampPlace = {
  readonly page: CampPage;
  /** Whose page of the army it is. Null: everybody. */
  readonly squad: string | null;
};

export type OnCamp = OnSquad & {
  readonly onPage: (page: CampPage) => void;
  readonly onRecruit: (unit: string) => void;
  readonly onMerge: OnMerge;
  readonly onBuy: OnGear["onBuy"];
  /** On to the next division with the same army. */
  readonly onGoOn: () => void;
  readonly onChallenge: (id: string) => void;
  readonly onWay: (other: boolean) => void;
  readonly onOrder: (id: string) => void;
  /** Null: on nothing. */
  readonly onWager: (id: string | null) => void;
  /** Takes back the last decision. Null: there is none since the last battle. */
  readonly onUndo: (() => void) | null;
  readonly onRestart: () => void;
  /** For the end, when everything is won. */
  readonly recommend: () => HTMLElement;
  /** Null if the story has none. */
  readonly music: Channel | null;
  readonly sound: Channel | null;
};

export function campScreen(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  around: LadderNews,
  place: CampPlace,
  picture: UnitPicture,
  on: OnCamp,
): HTMLElement {
  const { victories } = around;
  const step = stepOf(def, state);
  // Without an army there is only one thing to do
  const page = state.squads.length === 0 ? "recruit" : place.page;
  const one = state.squads.find(({ id }) => id === place.squad);
  const pages: Record<CampPage, () => readonly HTMLElement[]> = {
    fight: () => fightPage(story, def, state, around, picture, on),
    army: () =>
      one
        ? squadPage(story, def, state, one, picture, on)
        : [
            armyList(story, def, state, picture, on),
            ...mergeSection(story, def, state, victories, picture, on.onMerge),
          ],
    recruit: () => recruitPage(story, def, state, victories, picture, on.onRecruit),
    gear: () => gearPage(story, def, state, on),
    more: () => morePage(story, def, state, around.badges, on),
  };
  const fight = el(
    "a",
    {
      class: "button primary",
      attrs: { href: fightHash(story.id, def.id), "aria-keyshortcuts": "Enter" },
    },
    t("ladder.fight"),
  );
  return el(
    "div",
    { class: "camp" },
    el(
      "header",
      { class: "camp-header" },
      ladderBack(story),
      el("h1", {}, storyText(story.texts, `ladder.${def.id}`)),
      ...(on.onUndo ? [undo(on.onUndo)] : []),
      ...(step || def.division ? [el("p", { class: "ladder-purse" }, purseText(story, def, state))] : []),
      ...(step && state.squads.length > 0 ? [fight] : []),
    ),
    campMenu(page, one !== undefined, offersOf(story, def, state, victories), on.onPage),
    el(
      "main",
      { class: "camp-page", attrs: { "data-scroll": page === "army" && one ? one.id : page } },
      ...pages[page](),
    ),
  );
}

/** On narrow screens only its sign. */
function undo(onUndo: () => void): HTMLElement {
  const element = withKey(button("↶", onUndo), "Z");
  element.setAttribute("aria-label", t("battle.undo"));
  element.append(el("span", { class: "undo-text" }, t("battle.undo")));
  return element;
}

function fightPage(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  { news }: LadderNews,
  picture: UnitPicture,
  on: OnCamp,
): HTMLElement[] {
  const step = stepOf(def, state);
  const all = stepsOf(def, state).length;
  const now = Math.min(state.won + 1, all);
  return [
    el(
      "div",
      { class: "ladder-progress" },
      el("strong", {}, step ? battleText(def, state) : t("ladder.finished")),
      el("progress", {
        attrs: { max: all, value: state.won, "aria-label": t("ladder.battle", { now, all }) },
      }),
    ),
    ...(step ? [] : finished(story, def, state, on)),
    ...(news ? [reportOf(story, def, news.report, state), ...freshBadges(story, news.badges)] : []),
    ...(news && news.unlocked.length > 0
      ? [
          section(
            t("ladder.unlocked"),
            news.unlocked.map((unit) => unitCard(story, unit, state.faction, picture)),
            "unlocked",
          ),
        ]
      : []),
    ...(step ? [foes(story, def, state, step.map, picture, on)] : []),
  ];
}

const morePage = (
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  badges: Badges,
  { music, sound, onRestart }: OnCamp,
): HTMLElement[] => [
  el(
    "section",
    {},
    el("h2", {}, t("camp.others")),
    el(
      "div",
      { class: "camp-ways" },
      ...dailyLink(story, def),
      ...freeLink(def, freeHash(story.id, def.id)),
      ...onslaughtLink(story, def),
      ...puzzlesLink(story),
      ...practiceLink(story),
    ),
  ),
  ...badgeSection(story, def, badges),
  el(
    "section",
    {},
    el("h2", {}, t("camp.settings")),
    el(
      "div",
      { class: "camp-ways" },
      channelRow(music, t("music.title"), "J"),
      channelRow(sound, t("battle.sound"), "M"),
      restart(state, onRestart),
    ),
  ),
];

/** "Battle 3 of 12", in a division with its number. */
export function battleText(def: LadderDef, state: LadderState): string {
  const all = stepsOf(def, state).length;
  const battle = t("ladder.battle", { now: Math.min(state.won + 1, all), all });
  return state.division ? `${t("ladder.division", { number: state.division })} · ${battle}` : battle;
}

const section = (title: string, cards: readonly Node[], name = ""): HTMLElement =>
  el("section", { class: name }, el("h2", {}, title), el("div", { class: "city-cards" }, ...cards));

/** "Gems: 5", also when there are none. */
const purseText = ({ texts }: StoryPack, { start }: LadderDef, { purse }: LadderState): string =>
  Object.entries({ ...Object.fromEntries(Object.keys(start).map((id) => [id, 0])), ...purse })
    .map(([id, amount]) => t("ladder.purse", { name: storyText(texts, `resource.${id}`), amount }))
    .join(" · ");

/** Asks once more, unless there is nothing to lose. */
const restart = ({ squads, won, division = 0 }: LadderState, onRestart: () => void): HTMLElement =>
  squads.length === 0 || (won === 0 && division === 0)
    ? button(t("ladder.again"), onRestart)
    : sureButton(t("ladder.again"), t("ladder.sure"), onRestart);
