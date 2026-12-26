// Free battles with the armies of a ladder: remembers what was chosen, and nothing else. Belongs to the entry point, like
// ladder.ts.
import type { OpenBattle } from "./battle.ts";
import { type FreeChoice, freeBattle, readFreeChoice } from "./core/ladderFree.ts";
import { storyText, t } from "./i18n/i18n.ts";
import { ladderPicture } from "./ladder.ts";
import type { Models } from "./models.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { playBattle } from "./singleBattle.ts";
import type { LadderDef, StoryPack } from "./story/types.ts";
import { button } from "./ui/button.ts";
import { freeSetup } from "./ui/ladder/freeSetup.ts";

/** Also here, because a browser may forbid storage. */
let chosen: unknown = null;

function choiceOf(story: StoryPack, def: LadderDef): FreeChoice {
  if (!chosen) {
    try {
      chosen = JSON.parse(readSetting("free") ?? "null");
    } catch {
      // Begins with the first of everything
    }
  }
  return readFreeChoice(story, def, chosen);
}

/** `redraw` shows this anew. */
export function openFree(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  { redraw, onStart }: { readonly redraw: () => void; readonly onStart: () => void },
): HTMLElement {
  return freeSetup(story, def, choiceOf(story, def), ladderPicture(story, models), {
    onChange(choice) {
      chosen = choice;
      writeSetting("free", JSON.stringify(choice));
      redraw();
    },
    onStart,
  });
}

export function openFreeBattle(
  story: StoryPack,
  def: LadderDef,
  models: Models | null,
  on: { readonly again: () => void; readonly back: () => void; readonly error: (error: unknown) => void },
): OpenBattle {
  const choice = choiceOf(story, def);
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  const frame = {
    title: `${t("free.title")}: ${storyText(story.texts, `map.${choice.place}`)}`,
    back: button(t("free.back"), on.back),
    done: t("battle.again"),
    onDone: on.again,
    models,
    place: choice.place,
    onError: on.error,
  };
  // Two people see the same screen: whoever arranged second would know where the other one stands
  const together = choice.opponent === "human";
  return playBattle(story, freeBattle(story, def, choice, seed), frame, () => {}, together);
}
