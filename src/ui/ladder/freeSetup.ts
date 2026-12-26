// Before a free battle: who against whom, how many, where, and who plays the other side.
import type { DailyResult } from "../../core/ladderDaily.ts";
import { type FreeChoice, freeLaws, freePlaces, sizeOf, unitsOf } from "../../core/ladderFree.ts";
import { ordersOf } from "../../core/ladderOrders.ts";
import { DIFFICULTIES } from "../../core/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { opponentName } from "../battle/setupScreen.ts";
import { button } from "../button.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { ladderHash } from "../route.ts";
import { amountsText } from "../world/worldEventText.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { resultText } from "./battleSheet.ts";
import { freeArmy } from "./freeArmy.ts";
import { orderCards } from "./orderCards.ts";
import { placeInfo } from "./placeInfo.ts";

/** Out of the way of the ladder, but easy to find. Nothing if the story has no free battles. */
export const freeLink = (def: LadderDef, href: string): HTMLElement[] =>
  def.free ? [el("a", { class: "button", attrs: { href } }, t("free.title"))] : [];

/** `onChange`: draws it anew, because one answer changes the others. */
export function freeSetup(
  story: StoryPack,
  def: LadderDef,
  {
    choice,
    last,
  }: {
    readonly choice: FreeChoice;
    /** Of the battle just played, if somebody else could play it too. */
    readonly last: { readonly result: DailyResult; readonly share: HTMLElement } | null;
  },
  picture: UnitPicture,
  {
    onChange,
    onStart,
    onSame,
  }: {
    readonly onChange: (choice: FreeChoice) => void;
    readonly onStart: () => void;
    /** The last one again, with the same ground and the same luck. */
    readonly onSame: () => void;
  },
): HTMLElement {
  const text = (key: string) => storyText(story.texts, key);
  const laws = freeLaws(story, def);
  const sizes = def.free ?? [];
  const size = sizeOf(def, choice);
  // Drawn once for each question: a picture can only be in one place
  const factions = () =>
    Object.keys(def.armies).map((faction) => ({
      value: faction,
      title: text(`faction.${faction}`),
      text: text(`faction.${faction}.intro`),
      pictures: size
        ? unitsOf(story, def, faction, size).flatMap((unit) => picture(unit, faction) ?? [])
        : [],
    }));
  const opponents = ([...DIFFICULTIES, "human"] as const).map((value) => ({
    value,
    title: opponentName(story, value),
    text: t(`opponentInfo.${value}`),
  }));
  return el(
    "form",
    {
      class: "setup-screen",
      on: {
        submit: (event) => {
          event.preventDefault();
          onStart();
        },
      },
    },
    el(
      "header",
      { class: "setup-header" },
      el("a", { class: "button", attrs: { href: ladderHash(story.id, def.id) } }, t("ladder.back")),
      el("h1", {}, t("free.title")),
      el("button", { class: "button primary", attrs: { type: "submit" } }, t("setup.start")),
    ),
    ...(last
      ? [
          el(
            "div",
            { class: "lesson", attrs: { role: "status" } },
            el("p", {}, el("strong", {}, `${t("free.last")} ${resultText(last.result)}`)),
            el("p", {}, t("challenge.hint")),
            last.share,
            button(t("free.sameAgain"), onSame),
          ),
        ]
      : []),
    el("p", {}, t("free.info")),
    choiceCards("own", t("ladder.faction"), factions(), choice.own, (own) =>
      // Whoever takes over the other side leaves their own to it
      onChange({ ...choice, own, other: own === choice.other ? choice.own : choice.other }),
    ),
    choiceCards(
      "other",
      t("free.other"),
      factions().filter(({ value }) => value !== choice.own),
      choice.other,
      (other) => onChange({ ...choice, other }),
    ),
    choiceCards(
      "size",
      t("free.size"),
      [
        ...sizes.map((one) => ({
          value: one.id,
          title: text(`free.${one.id}`),
          text: t("free.sizeInfo", { count: unitsOf(story, def, choice.own, one).length }),
        })),
        ...(def.custom
          ? [
              {
                value: def.custom.id,
                title: text(`free.${def.custom.id}`),
                text: t("free.customInfo", { budget: amountsText(story, def.custom.budget) }),
              },
            ]
          : []),
      ],
      choice.size,
      (id) => onChange({ ...choice, size: id }),
    ),
    ...freeArmy(story, def, choice, picture, onChange),
    ...(def.orders
      ? orderCards(story, ordersOf(story, choice.own), choice.order, (order) =>
          onChange({ ...choice, order }),
        )
      : []),
    choiceCards(
      "place",
      t("free.place"),
      freePlaces(def).map((place) => ({
        value: place,
        title: text(`map.${place}`),
        text: [
          ...(story.boards?.some(({ id }) => id === place) ? [t("free.placeInfo")] : []),
          ...placeInfo(story, place),
        ].join(". "),
      })),
      choice.place,
      (place) => onChange({ ...choice, place }),
    ),
    ...(laws.length > 0
      ? [
          choiceCards(
            "law",
            t("law.title"),
            [
              { value: "", title: t("law.none"), text: t("law.noneText") },
              ...laws.map(({ id }) => ({
                value: id,
                title: text(`law.${id}`),
                text: text(`law.${id}.info`),
              })),
            ],
            choice.law ?? "",
            (law) => {
              const { law: _, ...rest } = choice;
              onChange(law ? { ...rest, law } : rest);
            },
          ),
        ]
      : []),
    choiceCards("opponent", t("setup.opponent"), opponents, choice.opponent, (opponent) =>
      onChange({ ...choice, opponent }),
    ),
  );
}
