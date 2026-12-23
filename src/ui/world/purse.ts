// What the player owns and what a day changes, always in sight.

import type { FactionId } from "../../core/state.ts";
import { balanceOf, purseOf } from "../../core/world/economy.ts";
import type { WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { signedText } from "./worldEventText.ts";

export function purseItems(story: StoryPack, world: WorldState, faction: FactionId): HTMLElement[] {
  const [purse, balance] = [purseOf(world, faction), balanceOf(story, world, faction)];
  return story.resources.map(({ id }) => {
    const [amount, daily] = [purse[id] ?? 0, balance[id] ?? 0];
    const name = storyText(story.texts, `resource.${id}`);
    // Tomorrow there will be too little: more than a colour says so
    const short = amount + daily < 0;
    const text = t("world.resource", { name, amount, daily: signedText(daily) });
    return el(
      "li",
      { class: short ? "short" : "", attrs: { title: text } },
      el("span", { class: "muted" }, name),
      el("span", {}, el("strong", {}, `${amount}`), ` ${signedText(daily)}${short ? " !" : ""}`),
    );
  });
}
