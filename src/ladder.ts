// A ladder on the screen: keeps the army between the battles and changes between camp and battle. Belongs to the entry
// point, like battle.ts.

import { badgesOf, keepBadges } from "./badges.ts";
import type { OpenBattle } from "./battle.ts";
import { unitLooks, unitPictures } from "./battleLooks.ts";
import {
  afterBattle,
  dismiss,
  type LadderReport,
  type LadderState,
  nextDivision,
  recruit,
  rise,
  rosterOf,
  startLadder,
  stepOf,
  train,
} from "./core/ladder.ts";
import { achievedIn, newBadges } from "./core/ladderBadges.ts";
import { challenge, ladderBattle, takeWay } from "./core/ladderBattle.ts";
import { type PastArmy, readChronicle, writeDown } from "./core/ladderChronicle.ts";
import { nameOf, tally } from "./core/ladderDeeds.ts";
import { buy, give } from "./core/ladderGear.ts";
import { merge } from "./core/ladderMerge.ts";
import { takeOrder } from "./core/ladderOrders.ts";
import { readLadder } from "./core/ladderRead.ts";
import { settleWager, stake } from "./core/ladderWager.ts";
import { stepsOf } from "./core/ladderWays.ts";
import { language, t } from "./i18n/i18n.ts";
import type { Models } from "./models.ts";
import { musicChannel, playMusic } from "./music.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { dateText, today } from "./platform/today.ts";
import { recommend } from "./recommend.ts";
import { playBattle } from "./singleBattle.ts";
import { openSounds } from "./sounds.ts";
import type { BadgeDef, LadderDef, StoryPack } from "./story/types.ts";
import { unitLetters } from "./ui/battle/names.ts";
import { el } from "./ui/el.ts";
import { goalText } from "./ui/ladder/badgeCards.ts";
import { battleText, type CampPlace, campScreen } from "./ui/ladder/campScreen.ts";
import { ladderSetup } from "./ui/ladder/ladderSetup.ts";
import { ladderHash } from "./ui/route.ts";
import { levelFrom } from "./ui/world/worldSetup.ts";

/** Also here, because a browser may forbid storage. */
let kept: { readonly story: string; readonly state: LadderState | null } | null = null;
/** Of the last battle, shown until the next one. `unlocked`: units that it has made available. */
let news: {
  readonly report: LadderReport;
  readonly unlocked: readonly string[];
  readonly badges: readonly BadgeDef[];
} | null = null;
const START: CampPlace = { page: "fight", squad: null };
/** Page of the camp that is open. */
let place = START;
/** Armies since the last battle, the oldest first: what was bought or let go can be taken back until the next one. */
let before: readonly LadderState[] = [];
/** Battles won in all games, by story and ladder. */
let victories: Record<string, number> | null = null;

function keep(story: string, state: LadderState | null): void {
  kept = { story, state };
  writeSetting("ladder", JSON.stringify(kept));
}

/** Earlier armies by story and ladder, as they are stored: read only by the ladder that knows them. */
let past: Readonly<Record<string, unknown>> | null = null;

function chronicleOf(story: StoryPack, def: LadderDef): readonly PastArmy[] {
  if (!past) {
    try {
      const stored: unknown = JSON.parse(readSetting("chronicle") ?? "null");
      past = typeof stored === "object" && stored !== null ? { ...stored } : {};
    } catch {
      past = {};
    }
  }
  return readChronicle(story, def, past[`${story.id}/${def.id}`]);
}

/** The army goes for good, what it has done stays. */
function letGo(story: StoryPack, def: LadderDef, state: LadderState): void {
  const after = writeDown(def, chronicleOf(story, def), state, today());
  past = { ...past, [`${story.id}/${def.id}`]: after };
  writeSetting("chronicle", JSON.stringify(past));
}

function wonSoFar(story: StoryPack, def: LadderDef): number {
  if (!victories) {
    victories = {};
    try {
      const stored: unknown = JSON.parse(readSetting("victories") ?? "null");
      for (const [key, won] of Object.entries(stored ?? {}))
        if (Number.isSafeInteger(won) && won > 0) victories[key] = won;
    } catch {
      // Begins anew
    }
  }
  const key = `${story.id}/${def.id}`;
  // Whoever was in the middle of a game before anybody counted: kept at once, a new game would forget them
  const won = running(story, def)?.won ?? 0;
  if (won > (victories[key] ?? 0)) count(key, won);
  return victories[key] ?? 0;
}

function count(key: string, won: number): void {
  victories = { ...victories, [key]: won };
  writeSetting("victories", JSON.stringify(victories));
}

function winOne(story: StoryPack, def: LadderDef): number {
  const now = wonSoFar(story, def) + 1;
  count(`${story.id}/${def.id}`, now);
  return now;
}

function running(story: StoryPack, def: LadderDef): LadderState | null {
  if (kept?.story !== story.id) {
    before = [];
    try {
      const stored: unknown = JSON.parse(readSetting("ladder") ?? "null");
      const { story: of, state } = (stored ?? {}) as { story?: unknown; state?: unknown };
      kept = { story: story.id, state: of === story.id ? readLadder(story, def, state) : null };
    } catch {
      kept = { story: story.id, state: null };
    }
  }
  return kept.state?.ladder === def.id ? kept.state : null;
}

/** Whole figures for the cards. */
export function ladderPicture(story: StoryPack, models: Models | null) {
  const drawn = models ? null : unitPictures(story, unitLooks(story, unitLetters(story)));
  return (unit: string, faction: string) =>
    models ? models.picture(unit, faction, true) : (drawn?.(unit, faction) ?? null);
}

/** Army and next enemy, or the choice of a faction if nothing has begun. `redraw` shows this anew. */
export function openCamp(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  redraw: () => void,
): HTMLElement {
  const picture = ladderPicture(story, models);
  const state = running(story, def);
  const won = wonSoFar(story, def);
  const change = (next: LadderState | null) => {
    keep(story.id, next);
    redraw();
  };
  const begin = (next: LadderState | null) => {
    before = [];
    change(next);
  };
  if (!state) {
    const level = levelFrom(readSetting("opponent"));
    const history = {
      victories: won,
      chronicle: chronicleOf(story, def),
      badges: badgesOf(story, def),
      dateOf: (day: number) => dateText(day, language()),
    };
    return ladderSetup(story, def, level, history, picture, (choice) => {
      writeSetting("opponent", choice.level);
      news = null;
      place = START;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
      begin(startLadder(def, { faction: choice.faction, difficulty: choice.level, seed }));
    });
  }
  const around = { news, victories: won, badges: badgesOf(story, def) };
  const decide = (next: LadderState) => {
    before = [...before, state];
    change(next);
  };
  return campScreen(story, def, state, around, place, picture, {
    onPage: (page) => {
      place = { page, squad: null };
      redraw();
    },
    onSquad: (squad) => {
      place = { page: "army", squad };
      redraw();
    },
    onRecruit: (unit) => decide(recruit(story, def, state, unit, won)),
    onRise: (id, unit) => decide(rise(story, state, id, unit)),
    onDismiss: (id) => decide(dismiss(story, def, state, id)),
    onMerge: (ids, unit) => decide(merge(story, def, state, won, ids, unit)),
    onBuy: (item) => decide(buy(story, def, state, item)),
    onGive: (item, id) => decide(give(story, state, item, id)),
    onTrain: (id) => decide(train(story, def, state, id)),
    onGoOn: () => {
      news = null;
      place = START;
      begin(nextDivision(def, state));
    },
    onChallenge: (id) => decide(challenge(story, def, state, id)),
    onWay: (other) => decide(takeWay(def, state, other)),
    onOrder: (id) => decide(takeOrder(story, def, state, id)),
    onWager: (id) => decide(stake(story, def, state, id)),
    onRestart: () => {
      news = null;
      letGo(story, def, state);
      begin(null);
    },
    onUndo:
      before.length > 0
        ? () => {
            const last = before.at(-1) ?? state;
            before = before.slice(0, -1);
            change(last);
          }
        : null,
    recommend,
    music: musicChannel(story),
    sound: openSounds(story)?.channel() ?? null,
  });
}

/** In the camp one's own people play. */
export function campMusic(story: StoryPack, def: LadderDef): void {
  const state = running(story, def);
  if (state) playMusic(story, [state.faction]);
}

/** The next battle, null if there is no army yet or nothing is left to win. */
export function openFight(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  onError: (error: unknown) => void,
): OpenBattle | null {
  const state = running(story, def);
  const step = state && stepOf(def, state);
  if (!state || !step || state.squads.length === 0) return null;
  // Whoever has seen the board has decided
  before = [];
  const camp = ladderHash(story.id, def.id);
  const begun = ladderBattle(story, def, state);
  const called = new Map(
    state.squads.flatMap((squad): [string, string][] => {
      const name = nameOf(def, state, squad);
      return name === null ? [] : [[squad.id, name]];
    }),
  );
  const staked = def.wagers?.goals.find(({ id }) => id === state.wager);
  return playBattle(
    story,
    begun,
    {
      called,
      ...(staked && { note: t("wager.note", { goal: goalText(staked) }) }),
      title: battleText(def, state),
      back: el("a", { class: "button", attrs: { href: camp } }, t("ladder.back")),
      done: t("ladder.done"),
      onDone: () => {
        location.hash = camp;
      },
      models,
      place: step.map,
      onError,
    },
    (battle, events) => {
      // At once: whoever closes the page now has won all the same
      const start = begun.battle ?? battle;
      const feats = tally(start, events, def);
      const after = afterBattle(story, def, state, battle, feats);
      const around = { before: state, steps: stepsOf(def, state).length };
      const done = achievedIn(start, battle, events, feats, around);
      const settled = settleWager(def, state, after, done);
      const badges = newBadges(def, badgesOf(story, def), done);
      keepBadges(story, def, badges);
      const before = rosterOf(def, state.faction, wonSoFar(story, def)).open;
      const now = after.report.won ? winOne(story, def) : wonSoFar(story, def);
      const { open } = rosterOf(def, state.faction, now);
      place = START;
      news = { report: settled.report, unlocked: open.filter((unit) => !before.includes(unit)), badges };
      keep(story.id, settled.state);
    },
  );
}
