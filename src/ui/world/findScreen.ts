// Something to find: what it looks like, and what each choice costs and brings.
import type { FactionId } from "../../core/state.ts";
import { choiceRefusal, choicesOf, findOf } from "../../core/world/finds.ts";
import type { Hero, WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { ChoiceDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { el } from "../el.ts";
import { card, dialogHeader, fillDialog, group, type OnCommand, offer } from "./dialog.ts";
import { amountsText } from "./worldEventText.ts";

export type FindScreen = {
  readonly element: HTMLDialogElement;
  /** Null closes it, and so does a hero with nothing to find. */
  readonly show: (world: WorldState, hero: Hero | null) => void;
};

/** Everything a choice does, one line for each effect. */
export function choiceFacts(story: StoryPack, faction: FactionId, choice: ChoiceDef): string[] {
  const { cost = {}, give = {}, heal, hurt, experience, reveal, joins } = choice;
  const [price, gain, unit] = [amountsText(story, cost), amountsText(story, give, true), joins?.[faction]];
  return [
    ...(price ? [t("find.cost", { cost: price })] : []),
    ...(gain ? [gain] : []),
    ...(unit ? [t("find.joins", { unit: unitName(story, unit) })] : []),
    ...(heal ? [t("find.heal", { heal })] : []),
    ...(experience ? [t("find.experience", { experience })] : []),
    ...(reveal ? [t("find.reveal", { reveal })] : []),
    ...(hurt ? [t("find.hurt", { hurt })] : []),
  ];
}

export function findScreen(story: StoryPack, onCommand: OnCommand, onClose: () => void): FindScreen {
  const element = el("dialog", { class: "city-screen", on: { close: onClose } });
  const show: FindScreen["show"] = (world, hero) => {
    const find = hero && findOf(world, hero);
    if (!hero || !find) {
      if (element.open) element.close();
      return;
    }
    const text = (part: string) => storyText(story.texts, `find.${find.find}${part}`);
    const cards = choicesOf(story, find).map((choice) => {
      const name = text(`.${choice.id}`);
      const command = { type: "choose", hero: hero.id, choice: choice.id } as const;
      const button = offer(t("find.choose"), name, choiceRefusal(world, hero, choice), command, onCommand);
      return card(name, choiceFacts(story, hero.faction, choice), button);
    });
    fillDialog(
      element,
      dialogHeader(element, text("")),
      el("p", {}, text(".text")),
      group(t("find.once"), cards),
    );
  };
  return { element, show };
}
