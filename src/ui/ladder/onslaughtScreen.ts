// Before an onslaught: whom one leads, with which army, and how far each faction has got.
import type { OnslaughtChoice, OnslaughtRecords, OnslaughtResult } from "../../core/ladderOnslaught.ts";
import { ordersOf } from "../../core/ladderOrders.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { ladderHash, onslaughtHash } from "../route.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { armyBuilder } from "./freeArmy.ts";
import { orderCards } from "./orderCards.ts";

/** Beside the free battles. Nothing if the story has none. */
export const onslaughtLink = (story: StoryPack, def: LadderDef): HTMLElement[] =>
  def.onslaught
    ? [el("a", { class: "button", attrs: { href: onslaughtHash(story.id, def.id) } }, t("onslaught.title"))]
    : [];

export function onslaughtScreen(
  story: StoryPack,
  def: LadderDef,
  {
    choice,
    records,
    last,
  }: {
    readonly choice: OnslaughtChoice;
    readonly records: OnslaughtRecords;
    /** Of the battle just played. */
    readonly last: { readonly result: OnslaughtResult; readonly best: boolean } | null;
  },
  picture: UnitPicture,
  {
    onChange,
    onStart,
    share,
  }: {
    readonly onChange: (choice: OnslaughtChoice) => void;
    readonly onStart: () => void;
    readonly share: (text: string) => HTMLElement;
  },
): HTMLElement {
  const { waves = 0, every = 0, rest = 0 } = def.onslaught ?? {};
  const nameOf = (faction: string) => storyText(story.texts, `faction.${faction}`);
  const resultText = ({ won, wave, routed }: OnslaughtResult) =>
    t(won ? "onslaught.won" : "onslaught.lost", { wave, all: waves, routed });
  const record = records[choice.own];
  const factions = Object.keys(def.armies).map((faction) => {
    const best = records[faction];
    return {
      value: faction,
      title: nameOf(faction),
      text: best ? resultText(best) : t("onslaught.untried"),
    };
  });
  return el(
    "div",
    { class: "setup-screen" },
    el(
      "header",
      { class: "setup-header" },
      el("a", { class: "button", attrs: { href: ladderHash(story.id, def.id) } }, t("ladder.back")),
      el("h1", {}, t("onslaught.title")),
      button(t(last ? "daily.again" : "setup.start"), onStart, "primary"),
    ),
    ...(last || record
      ? [
          el(
            "div",
            { class: "lesson", attrs: { role: "status" } },
            ...(last ? [el("p", {}, el("strong", {}, resultText(last.result)))] : []),
            ...(last?.best ? [el("p", {}, t("onslaught.record"))] : []),
            ...(record && !last?.best ? [el("p", {}, `${t("daily.best")} ${resultText(record)}`)] : []),
            ...(record
              ? [share(t("onslaught.challenge", { own: nameOf(choice.own), result: resultText(record) }))]
              : []),
          ),
        ]
      : []),
    el("p", {}, t("onslaught.info", { waves, every, rest })),
    choiceCards("own", t("ladder.faction"), factions, choice.own, (own) => onChange({ ...choice, own })),
    ...(def.orders
      ? orderCards(story, ordersOf(story, choice.own), choice.order, (order) =>
          onChange({ ...choice, order }),
        )
      : []),
    ...armyBuilder(story, def, choice, picture, (army) => onChange({ ...choice, army })),
  );
}
