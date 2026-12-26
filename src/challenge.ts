// Battles passed on to friends: the button that does it, and the screen for whoever opens the address. Belongs to the entry
// point, like freeBattle.ts.
import type { OpenBattle } from "./battle.ts";
import { type Challenge, challengeCode, readChallenge } from "./core/ladderChallenge.ts";
import { type DailyResult, isBetter, resultOf } from "./core/ladderDaily.ts";
import { freeBattle } from "./core/ladderFree.ts";
import { t } from "./i18n/i18n.ts";
import { ladderPicture } from "./ladder.ts";
import type { Models } from "./models.ts";
import { homeLink, passOn } from "./platform/passOn.ts";
import { playBattle } from "./singleBattle.ts";
import type { LadderDef, StoryPack } from "./story/types.ts";
import { button } from "./ui/button.ts";
import { namesOf, resultText } from "./ui/ladder/battleSheet.ts";
import { brokenChallenge, challengeScreen } from "./ui/ladder/challengeScreen.ts";
import { recommendRow } from "./ui/recommendRow.ts";
import { challengeHash } from "./ui/route.ts";

/** Only as long as the page is open: the best result against a challenge. */
let best: { readonly code: string; readonly result: DailyResult } | null = null;

export function challengeRow(story: StoryPack, def: LadderDef, challenge: Challenge): HTMLElement {
  const { choice, result } = challenge;
  const sides = { attacker: choice.own, defender: choice.other };
  const text = t("challenge.text", {
    ...namesOf(story, { sides }, choice.place),
    result: resultText(result),
  });
  const url = homeLink() + challengeHash(story.id, def.id, challengeCode(story, def, challenge));
  const onShare = () => passOn({ title: t("challenge.title"), text, url, copy: `${text} ${url}` });
  return recommendRow(url, onShare, t("daily.share"));
}

export function openChallenge(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  code: string,
  onStart: () => void,
): HTMLElement {
  const challenge = readChallenge(story, def, code);
  if (!challenge) return brokenChallenge(story, def);
  const { battle } = freeBattle(story, def, challenge.choice, challenge.seed);
  if (!battle) throw new Error("A challenge without a battle");
  const own = best?.code === code ? best.result : null;
  return challengeScreen(story, def, { challenge, battle, own }, ladderPicture(story, models), {
    onStart,
    share: (result) => challengeRow(story, def, { ...challenge, result }),
  });
}

/** `on.back`: to the screen with the result. */
export function openChallengeBattle(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  code: string,
  on: { readonly back: () => void; readonly error: (error: unknown) => void },
): OpenBattle {
  const challenge = readChallenge(story, def, code);
  if (!challenge) throw new Error("This challenge cannot be read");
  const { choice, seed } = challenge;
  const { place } = choice;
  const sides = { attacker: choice.own, defender: choice.other };
  return playBattle(
    story,
    freeBattle(story, def, choice, seed),
    {
      title: `${t("challenge.title")}: ${namesOf(story, { sides }, place).place}`,
      back: button(t("battle.back"), on.back),
      done: t("ladder.done"),
      onDone: on.back,
      models,
      place,
      onError: on.error,
    },
    (battle) => {
      const result = resultOf(story, battle, "attacker");
      if (best?.code !== code || isBetter(result, best.result)) best = { code, result };
    },
  );
}
