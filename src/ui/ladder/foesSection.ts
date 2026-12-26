// Whom the player meets in the next battle of a ladder, and where: enough to choose the right ones for it.
import type { LadderState } from "../../core/ladder.ts";
import { rewardOf, stepsOf } from "../../core/ladder.ts";
import {
  bossOf,
  challengesOf,
  foeLevelOf,
  foeOf,
  foesOf,
  lawOf,
  ordersIn,
  treasureOf,
} from "../../core/ladderBattle.ts";
import { wagersOf } from "../../core/ladderWager.ts";
import { otherWay, usualFoe, type Way } from "../../core/ladderWays.ts";
import { canPay } from "../../core/world/economy.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { orderText } from "../battle/squadText.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { amountsText } from "../world/worldEventText.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { goalText } from "./badgeCards.ts";
import { lawText, placeInfo } from "./placeInfo.ts";
import { levelText, unitCard } from "./unitCards.ts";

/** Each kind once, with how many of it there are. */
export function foes(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  map: string,
  picture: UnitPicture,
  on: {
    readonly onChallenge: (id: string) => void;
    readonly onWager: (id: string | null) => void;
    readonly onWay: (other: boolean) => void;
  },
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
    ...ways(story, def, state, on.onWay),
    el("h2", {}, t("ladder.foes", { faction: storyText(story.texts, `faction.${faction}`) })),
    ...(foeLevelOf(def, state) > 0 ? [el("p", {}, levelText(def, foeLevelOf(def, state)))] : []),
    el("p", { class: "muted" }, t("ladder.place", { map: storyText(story.texts, `map.${map}`) })),
    ...[lawOf(def, state)?.id ?? []].flat().map((id) => el("p", {}, el("strong", {}, lawText(story, id)))),
    ...[...placeInfo(story, map), ...(treasureOf(def, state).length > 0 ? [t("ladder.treasure")] : [])].map(
      (text) => el("p", {}, el("strong", {}, text)),
    ),
    ...(ordersIn(def, state) > 0 ? [state.faction, faction] : []).flatMap((one) => orderLine(story, one)),
    ...(challenges.length > 1
      ? [choiceCards("challenge", t("ladder.challenge"), challenges, state.challenge, on.onChallenge)]
      : []),
    ...wagers(story, def, state, on.onWager),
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

/** What a faction can call once: both sides have one, and whoever knows the other can prepare. */
function orderLine({ texts, factions }: StoryPack, faction: string): HTMLElement[] {
  const order = factions.find(({ id }) => id === faction)?.order;
  if (!order) return [];
  const names = {
    faction: storyText(texts, `faction.${faction}`),
    order: storyText(texts, `order.${order.id}`),
  };
  return [el("p", { class: "muted" }, t("ladder.order", { ...names, info: orderText(order) }))];
}

/** Where to, and against whom. Nothing if there is only one way. */
function ways(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  onWay: (other: boolean) => void,
): HTMLElement[] {
  const usual = stepsOf(def, state)[state.won];
  const other = otherWay(def, state, usual);
  if (!usual || !other) return [];
  const card = (value: string, { map, foe }: Way) => ({
    value,
    title: storyText(story.texts, `map.${map}`),
    text: t("way.foe", { faction: storyText(story.texts, `faction.${foe}`) }),
  });
  const cards = [card("usual", { map: usual.map, foe: usualFoe(def, state) }), card("other", other)];
  const chosen = state.way ? "other" : "usual";
  return [choiceCards("way", t("way.title"), cards, chosen, (value) => onWay(value === "other"))];
}

/** Something to do besides winning. Nothing if there is nothing to choose, or too little to stake. */
function wagers(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  onWager: (id: string | null) => void,
): HTMLElement[] {
  const offers = wagersOf(story, def, state);
  const { wagers: rules } = def;
  if (!rules || offers.length === 0) return [];
  const stake = amountsText(story, rules.stake);
  if (state.wager === undefined && !canPay(state.purse, rules.stake))
    return [el("p", { class: "muted" }, t("wager.poor", { stake }))];
  const cards = offers.map((wager) => {
    // The others count after a defeat too, and that is worth knowing
    const needsVictory = wager.goal.of === "unhurt" || wager.goal.of === "fast";
    const text = t(needsVictory ? "wager.prizeVictory" : "wager.prize", {
      stake,
      prize: amountsText(story, wager.prize),
    });
    return { value: wager.id, title: goalText(wager), text };
  });
  const none = { value: "", title: t("wager.none"), text: t("wager.noneText") };
  return [
    choiceCards("wager", t("wager.title"), [none, ...cards], state.wager ?? "", (id) => onWager(id || null)),
  ];
}
