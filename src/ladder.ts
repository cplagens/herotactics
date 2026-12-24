// A ladder on the screen: keeps the army between the battles and changes between camp and battle. Belongs to the entry
// point, like battle.ts.

import type { OpenBattle } from "./battle.ts";
import { unitLooks, unitPictures } from "./battleLooks.ts";
import {
  afterBattle,
  type LadderReport,
  type LadderState,
  ladderBattle,
  readLadder,
  recruit,
  recruitsOf,
  startLadder,
  stepOf,
} from "./core/ladder.ts";
import { t } from "./i18n/i18n.ts";
import type { Models } from "./models.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { playBattle } from "./singleBattle.ts";
import type { LadderDef, StoryPack } from "./story/types.ts";
import { unitLetters } from "./ui/battle/names.ts";
import { el } from "./ui/el.ts";
import { campScreen } from "./ui/ladder/campScreen.ts";
import { ladderSetup } from "./ui/ladder/ladderSetup.ts";
import { ladderHash } from "./ui/route.ts";
import { levelFrom } from "./ui/world/worldSetup.ts";

/** Also here, because a browser may forbid storage. */
let kept: { readonly story: string; readonly state: LadderState | null } | null = null;
/** Of the last battle, shown until the next one. */
let news: LadderReport | null = null;

function keep(story: string, state: LadderState | null): void {
  kept = { story, state };
  writeSetting("ladder", JSON.stringify(kept));
}

function running(story: StoryPack, def: LadderDef): LadderState | null {
  if (kept?.story !== story.id) {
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

/** Army and next enemy, or the choice of a faction if nothing has begun. `redraw` shows this anew. */
export function openCamp(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  redraw: () => void,
): HTMLElement {
  const drawn = models ? null : unitPictures(story, unitLooks(story, unitLetters(story)));
  const picture = (unit: string, faction: string) =>
    models ? models.picture(unit, faction, true) : (drawn?.(unit, faction) ?? null);
  const state = running(story, def);
  const change = (next: LadderState | null) => {
    keep(story.id, next);
    redraw();
  };
  if (!state) {
    const level = levelFrom(readSetting("opponent"));
    return ladderSetup(story, def, level, picture, (choice) => {
      writeSetting("opponent", choice.level);
      news = null;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
      change(startLadder(def, { faction: choice.faction, difficulty: choice.level, seed }));
    });
  }
  return campScreen(story, def, state, news, picture, {
    onRecruit: (unit) => change(recruit(def, state, unit)),
    onRestart: () => change(null),
  });
}

/** The next battle, null if somebody has to join first or nothing is left to win. */
export function openFight(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  onError: (error: unknown) => void,
): OpenBattle | null {
  const state = running(story, def);
  if (!state || !stepOf(def, state) || recruitsOf(def, state).length > 0) return null;
  const camp = ladderHash(story.id, def.id);
  return playBattle(
    story,
    ladderBattle(story, def, state),
    {
      title: t("ladder.battle", { now: state.won + 1, all: def.steps.length }),
      back: el("a", { class: "button", attrs: { href: camp } }, t("ladder.back")),
      done: t("ladder.done"),
      onDone: () => {
        location.hash = camp;
      },
      models,
      onError,
    },
    (battle) => {
      // At once: whoever closes the page now has won all the same
      const after = afterBattle(story, def, state, battle);
      news = after.report;
      keep(story.id, after.state);
    },
  );
}
