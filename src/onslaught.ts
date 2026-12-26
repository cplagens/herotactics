// The onslaught on the screen: remembers the army and how far each faction has got. Belongs to the entry point, like
// freeBattle.ts.
import type { OpenBattle } from "./battle.ts";
import {
  type OnslaughtChoice,
  type OnslaughtRecords,
  type OnslaughtResult,
  onslaughtBattle,
  onslaughtResult,
  placeIn,
  readOnslaught,
  withResult,
} from "./core/ladderOnslaught.ts";
import { storyText, t } from "./i18n/i18n.ts";
import { ladderPicture } from "./ladder.ts";
import type { Models } from "./models.ts";
import { homeLink, passOn } from "./platform/passOn.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { playBattle } from "./singleBattle.ts";
import type { LadderDef, StoryPack } from "./story/types.ts";
import { button } from "./ui/button.ts";
import { onslaughtScreen } from "./ui/ladder/onslaughtScreen.ts";
import { recommendRow } from "./ui/recommendRow.ts";
import { onslaughtHash } from "./ui/route.ts";

type Kept = { readonly choice: OnslaughtChoice; readonly records: OnslaughtRecords };
/** Also here, because a browser may forbid storage. */
let kept: Kept | null = null;
/** Only as long as the page is open. */
let last: { readonly own: string; readonly result: OnslaughtResult; readonly best: boolean } | null = null;

function keptOf(story: StoryPack, def: LadderDef): Kept {
  let stored: unknown = kept && { ...kept.choice, records: kept.records };
  if (!stored) {
    try {
      stored = JSON.parse(readSetting("onslaught") ?? "null");
    } catch {
      // Begins with the first of everything
    }
  }
  return readOnslaught(story, def, stored);
}

function keep(next: Kept): void {
  kept = next;
  writeSetting("onslaught", JSON.stringify({ ...next.choice, records: next.records }));
}

/** `redraw` shows this anew. */
export function openOnslaught(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  { redraw, onStart }: { readonly redraw: () => void; readonly onStart: () => void },
): HTMLElement {
  const { choice, records } = keptOf(story, def);
  const url = homeLink() + onslaughtHash(story.id, def.id);
  const shown = last?.own === choice.own ? last : null;
  return onslaughtScreen(story, def, { choice, records, last: shown }, ladderPicture(story, models), {
    onChange(next) {
      keep({ choice: next, records });
      redraw();
    },
    onStart,
    share: (text) =>
      recommendRow(
        url,
        () => passOn({ title: t("onslaught.title"), text, url, copy: `${text} ${url}` }),
        t("daily.share"),
      ),
  });
}

/** `on.back`: to the screen with the result. */
export function openOnslaughtBattle(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  on: { readonly back: () => void; readonly error: (error: unknown) => void },
): OpenBattle {
  const { choice } = keptOf(story, def);
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  const place = placeIn(def, seed);
  return playBattle(
    story,
    onslaughtBattle(story, def, choice, seed),
    {
      title: `${t("onslaught.title")}: ${storyText(story.texts, `map.${place}`)}`,
      back: button(t("battle.back"), on.back),
      done: t("ladder.done"),
      onDone: on.back,
      models,
      place,
      onError: on.error,
    },
    (battle) => {
      const { records } = keptOf(story, def);
      const result = onslaughtResult(battle);
      const next = withResult(records, choice.own, result);
      last = { own: choice.own, result, best: next !== records };
      keep({ choice, records: next });
    },
  );
}
