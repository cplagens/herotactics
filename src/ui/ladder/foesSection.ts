// Whom the player meets in the next battle of a ladder, and where: enough to choose the right ones for it.
import type { LadderState } from "../../core/ladder.ts";
import { rewardOf } from "../../core/ladder.ts";
import { bossOf, challengesOf, foeLevelOf, foeOf, foesOf, rivalOf } from "../../core/ladderBattle.ts";
import { nameOfRival, priceOf, rivalShield } from "../../core/ladderRival.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { amountsText } from "../world/worldEventText.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { placeInfo } from "./placeInfo.ts";
import { levelText, unitCard } from "./unitCards.ts";

/** Each kind once, with how many of it there are. */
export function foes(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  map: string,
  picture: UnitPicture,
  onChallenge: (id: string) => void,
): HTMLElement {
  const challenges = challengesOf(story, def, state).map(({ id, raised }) => {
    const reward = t("ladder.reward", { reward: amountsText(story, rewardOf(def, state, id)) });
    const title = storyText(story.texts, `challenge.${id}`);
    return { value: id, title, text: raised > 0 ? `${t("ladder.raised")} ${reward}` : reward };
  });
  const faction = foeOf(def, state);
  const boss = bossOf(def, state);
  const counts = new Map<string, number>();
  for (const unit of foesOf(story, def, state).filter((one) => one !== boss))
    counts.set(unit, (counts.get(unit) ?? 0) + 1);
  return el(
    "section",
    {},
    el("h2", {}, t("ladder.foes", { faction: storyText(story.texts, `faction.${faction}`) })),
    ...(foeLevelOf(def, state) > 0 ? [el("p", {}, levelText(def, foeLevelOf(def, state)))] : []),
    el("p", { class: "muted" }, t("ladder.place", { map: storyText(story.texts, `map.${map}`) })),
    ...placeInfo(story, map).map((text) => el("p", {}, el("strong", {}, text))),
    ...rivalCard(story, def, state, picture),
    ...(challenges.length > 1
      ? [choiceCards("challenge", t("ladder.challenge"), challenges, state.challenge, onChallenge)]
      : []),
    // With everything it can do: whoever knows that can prepare
    ...(boss
      ? [
          el(
            "div",
            { class: "boss-place" },
            unitCard(story, boss, faction, picture, {
              more: [el("span", { class: "boss" }, t("ladder.boss"))],
            }),
          ),
        ]
      : []),
    el(
      "ul",
      { class: "foes" },
      ...[...counts].map(([unit, count]) =>
        el(
          "li",
          {},
          ...[picture(unit, faction)].flatMap((canvas) => canvas ?? []),
          el("span", {}, count > 1 ? `${count} × ${unitName(story, unit)}` : unitName(story, unit)),
        ),
      ),
    ),
  );
}

/** Whom one knows already, and what it brings to beat them this time. */
function rivalCard(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  picture: UnitPicture,
): HTMLElement[] {
  const met = rivalOf(def, state);
  const unit = met && foesOf(story, def, state)[Number(met.id.slice(1)) - 1];
  if (!met || !unit) return [];
  const { rival, faction } = met;
  const facts = [
    t("rival.deeds", { count: rival.routed }),
    t("rival.shield", { amount: rivalShield(def, rival) }),
    t("rival.price", { price: amountsText(story, priceOf(def, rival)) }),
  ];
  const title = t("ladder.called", { name: nameOfRival(def, faction, rival), unit: unitName(story, unit) });
  const more = [
    el("span", { class: "boss" }, t("rival.title")),
    ...facts.map((text) => el("span", {}, text)),
  ];
  return [el("div", { class: "boss-place" }, unitCard(story, unit, faction, picture, { title, more }))];
}
