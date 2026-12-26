// Between two battles of a ladder: what the last one has brought, the army, who can join or rise, and whom to meet next.
import {
  canTrain,
  costOf,
  type LadderReport,
  type LadderState,
  recruitsOf,
  risesOf,
  rosterOf,
  stepOf,
  stepsOf,
} from "../../core/ladder.ts";
import type { Badges } from "../../core/ladderBadges.ts";
import { lawOf } from "../../core/ladderBattle.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { BadgeDef, LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { button, sureButton } from "../button.ts";
import { type Channel, channelRow } from "../channelRow.ts";
import { el } from "../el.ts";
import { practiceLink, puzzlesLink } from "../practiceScreen.ts";
import { fightHash, freeHash } from "../route.ts";
import { amountsText } from "../world/worldEventText.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { badgeSection, freshBadges } from "./badgeCards.ts";
import { dailyLink } from "./dailyScreen.ts";
import { foes } from "./foesSection.ts";
import { freeLink } from "./freeSetup.ts";
import { gearSection, type OnGear } from "./gearCards.ts";
import { ladderBack, victoriesText } from "./ladderSetup.ts";
import { mergeSection, type OnMerge } from "./mergeCards.ts";
import { onslaughtLink } from "./onslaughtScreen.ts";
import { lawText } from "./placeInfo.ts";
import { calledText, priced, squadCard, unitCard } from "./unitCards.ts";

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

export function campScreen(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  { news, victories, badges }: LadderNews,
  picture: UnitPicture,
  on: {
    readonly onRecruit: (unit: string) => void;
    readonly onRise: (id: string, unit: string) => void;
    readonly onTrain: (id: string) => void;
    readonly onDismiss: (id: string) => void;
    readonly onMerge: OnMerge;
    readonly onBuy: OnGear["onBuy"];
    readonly onGive: OnGear["onGive"];
    /** On to the next division with the same army. */
    readonly onGoOn: () => void;
    readonly onChallenge: (id: string) => void;
    readonly onWay: (other: boolean) => void;
    readonly onOrder: (id: string) => void;
    /** Null: on nothing. */
    readonly onWager: (id: string | null) => void;
    readonly onRestart: () => void;
    /** For the end, when everything is won. */
    readonly recommend: () => HTMLElement;
    /** Null if the story has none. */
    readonly music: Channel | null;
    readonly sound: Channel | null;
  },
): HTMLElement {
  const step = stepOf(def, state);
  const recruits = recruitsOf(def, state, victories);
  const all = stepsOf(def, state).length;
  const now = Math.min(state.won + 1, all);
  const fight =
    step && state.squads.length > 0
      ? [
          el(
            "a",
            {
              class: "button primary",
              attrs: { href: fightHash(story.id, def.id), "aria-keyshortcuts": "Enter" },
            },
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
      el("strong", {}, step ? battleText(def, state) : t("ladder.finished")),
      el("progress", {
        attrs: { max: all, value: state.won, "aria-label": t("ladder.battle", { now, all }) },
      }),
    ),
    ...(step ? [] : finished(story, def, state, on)),
    ...(step || def.division ? [el("p", { class: "ladder-purse" }, purseText(story, def, state))] : []),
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
    ...(state.squads.length > 0
      ? [
          section(
            t("ladder.army", { count: state.squads.length, limit: def.limit }),
            state.squads.map((squad) => squadCard(story, def, state, squad, picture, on)),
          ),
        ]
      : []),
    ...gearSection(story, def, state, on),
    ...mergeSection(story, def, state, victories, picture, on.onMerge),
    ...(recruits.length > 0
      ? [
          section(
            t(state.squads.length === 0 ? "ladder.joinsFirst" : "ladder.joins"),
            recruits.map((unit) => {
              const label = t("ladder.joinLabel", { unit: unitName(story, unit) });
              const join = priced(story, state, costOf(story, unit), t("ladder.join"), label, () =>
                on.onRecruit(unit),
              );
              return unitCard(story, unit, state.faction, picture, { below: [join] });
            }),
          ),
        ]
      : []),
    ...(step ? [foes(story, def, state, step.map, picture, on)] : []),
    ...locked(def, state, victories, picture),
    ...badgeSection(story, def, badges),
    el(
      "div",
      { class: "camp-ways" },
      ...dailyLink(story, def),
      ...freeLink(def, freeHash(story.id, def.id)),
      ...onslaughtLink(story, def),
      ...puzzlesLink(story),
      ...practiceLink(story),
      restart(state, on.onRestart),
    ),
    el(
      "div",
      { class: "camp-ways" },
      channelRow(on.music, t("music.title"), "J"),
      channelRow(on.sound, t("battle.sound"), "M"),
    ),
  );
}

/** "Battle 3 of 12", in a division with its number. */
export function battleText(def: LadderDef, state: LadderState): string {
  const all = stepsOf(def, state).length;
  const battle = t("ladder.battle", { now: Math.min(state.won + 1, all), all });
  return state.division ? `${t("ladder.division", { number: state.division })} · ${battle}` : battle;
}

/** Everything is won: on with the same army, where there is something to go on to. */
function finished(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  { onGoOn, recommend }: { readonly onGoOn: () => void; readonly recommend: () => HTMLElement },
): HTMLElement[] {
  if (!def.division) return [el("p", {}, t("ladder.finishedInfo")), recommend()];
  const { division = 0 } = state;
  const law = lawOf(def, { ...state, division: division + 1 });
  const next = { number: division + 1 };
  return [
    el("p", {}, t(division > 0 ? "ladder.divisionWon" : "ladder.divisionOpen", next)),
    ...(law ? [el("p", {}, el("strong", {}, lawText(story, law.id)))] : []),
    button(t("ladder.goOn", next), onGoOn, "primary"),
    recommend(),
  ];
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

function wagerText(story: StoryPack, def: LadderDef, wager: LadderReport["wager"]): string[] {
  const staked = def.wagers?.goals.find(({ id }) => id === wager?.id);
  if (!wager || !staked) return [];
  return [wager.won ? t("wager.won", { prize: amountsText(story, staked.prize, true) }) : t("wager.lost")];
}

function reportOf(
  story: StoryPack,
  def: LadderDef,
  { won, earned, found, best, squads, wager }: LadderReport,
  state: LadderState,
): HTMLElement {
  // Not those that have risen since
  const waits = (id: string) =>
    state.squads.some((squad) => squad.id === id && risesOf(story, squad).length > 0);
  // By now it may have left, or have another rank
  const called = (id: string, unit: string) => {
    const name = state.squads.find((squad) => squad.id === id)?.name;
    return calledText(story, def, state, { unit, ...(name !== undefined && { name }) });
  };
  const hero = best && squads.find(({ id }) => id === best.id);
  const lines = [
    amountsText(story, earned, true),
    ...(found ? [t("ladder.found", { loot: amountsText(story, found, true) })] : []),
    ...wagerText(story, def, wager),
    ...(hero ? [t("ladder.best", { ...best, name: called(hero.id, hero.unit) })] : []),
    ...(hero && best.leaders > 0 ? [t("ladder.bestLeader", { name: called(hero.id, hero.unit) })] : []),
    ...squads.flatMap(({ id, unit, ready }) =>
      ready && waits(id) ? [t("ladder.canRise", { unit: called(id, unit) })] : [],
    ),
    ...(state.squads.some((squad) => canTrain(story, def, squad)) ? [t("ladder.canTrain")] : []),
  ].filter(Boolean);
  return el(
    "div",
    { class: "lesson", attrs: { role: "status" } },
    el("p", {}, t(won ? "ladder.won" : "ladder.lost")),
    ...lines.map((text) => el("p", {}, el("strong", {}, text))),
  );
}

/** Asks once more, unless there is nothing to lose. */
const restart = ({ squads, won, division = 0 }: LadderState, onRestart: () => void): HTMLElement =>
  squads.length === 0 || (won === 0 && division === 0)
    ? button(t("ladder.again"), onRestart)
    : sureButton(t("ladder.again"), t("ladder.sure"), onRestart);
