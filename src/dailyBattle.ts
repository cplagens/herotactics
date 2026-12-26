// The battle of the day on the screen: draws it from the date, and remembers the best result. Belongs to the entry point,
// like freeBattle.ts.
import type { OpenBattle } from "./battle.ts";
import {
  addResult,
  type DailyRecord,
  dailyBattle,
  dailyChoice,
  readRecord,
  recordOn,
  resultOf,
} from "./core/ladderDaily.ts";
import { language, storyText, t } from "./i18n/i18n.ts";
import { ladderPicture } from "./ladder.ts";
import type { Models } from "./models.ts";
import { homeLink, passOn } from "./platform/passOn.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { dateText, today } from "./platform/today.ts";
import { playBattle } from "./singleBattle.ts";
import type { LadderDef, StoryPack } from "./story/types.ts";
import { button } from "./ui/button.ts";
import { dailyScreen } from "./ui/ladder/dailyScreen.ts";
import { recommendRow } from "./ui/recommendRow.ts";
import { dailyHash } from "./ui/route.ts";

/** Also here, because a browser may forbid storage. */
let kept: DailyRecord | null = null;

function record(): DailyRecord {
  if (!kept) {
    try {
      kept = readRecord(JSON.parse(readSetting("daily") ?? "null"));
    } catch {
      kept = readRecord(null);
    }
  }
  return kept;
}

export function openDaily(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  onStart: () => void,
): HTMLElement {
  const day = today();
  const date = dateText(day, language());
  const url = homeLink() + dailyHash(story.id, def.id);
  return dailyScreen(
    story,
    def,
    { record: recordOn(record(), day), day, date },
    ladderPicture(story, models),
    {
      onStart,
      share: (text) =>
        recommendRow(
          url,
          () => passOn({ title: t("daily.title"), text, url, copy: `${text} ${url}` }),
          t("daily.share"),
        ),
    },
  );
}

/** `on.back`: to the screen with the result. */
export function openDailyBattle(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  on: { readonly back: () => void; readonly error: (error: unknown) => void },
): OpenBattle {
  // Whoever plays past midnight still finishes the battle of the day it began on
  const day = today();
  const { place } = dailyChoice(story, def, day);
  return playBattle(
    story,
    dailyBattle(story, def, day),
    {
      title: `${t("daily.title")}: ${storyText(story.texts, `map.${place}`)}`,
      back: button(t("battle.back"), on.back),
      done: t("ladder.done"),
      onDone: on.back,
      models,
      place,
      onError: on.error,
    },
    (battle) => {
      kept = addResult(record(), day, resultOf(story, battle, "attacker"));
      writeSetting("daily", JSON.stringify(kept));
    },
  );
}
