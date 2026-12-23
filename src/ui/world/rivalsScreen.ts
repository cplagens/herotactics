// The others: war or treaty with each of them, what an AI thinks of the player and why, and what can be offered.
import type { FactionId } from "../../core/state.ts";
import { type Attitude, BEATEN, PEACE_FROM, TRUCE_FROM } from "../../core/world/attitude.ts";
import {
  isBreakable,
  MOST_GIFT,
  offerRefusal,
  POINT,
  TRUCE,
  treatyOf,
  tributeRefusal,
} from "../../core/world/diplomacy.ts";
import { moneyOf } from "../../core/world/economy.ts";
import type { Offer, OfferKind, WorldState } from "../../core/world/state.ts";
import { t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { dialogHeader, fillDialog, note, type OnCommand } from "./dialog.ts";
import { amountsText, signedText } from "./worldEventText.ts";
import { factionName } from "./worldInfo.ts";

/** Paid at once: a good part of a truce, for a day or two of income. */
const TRIBUTE = 100;

/** By faction: of those that the AI plays, what they think of the player. */
export type Attitudes = Readonly<Record<FactionId, Attitude>>;

export type RivalsScreen = {
  readonly element: HTMLDialogElement;
  readonly show: (world: WorldState, viewer: FactionId, attitudes: Attitudes, open: boolean) => void;
};

/** Whether somebody waits for an answer of this faction. */
export const isAsked = (world: WorldState, viewer: FactionId): boolean =>
  world.turn === viewer && world.offers.some(({ to }) => to === viewer);

export function treatyText(world: WorldState, viewer: FactionId, rival: FactionId): string {
  const treaty = treatyOf(world, viewer, rival);
  if (!treaty) return t("rivals.war");
  if (treaty.until === null) return t("rivals.peace");
  if (treaty.until === world.day) return t("rivals.lastDay");
  return t("rivals.truce", { day: treaty.until });
}

/** "−10 Only one can win", the weightiest first. */
export const reasonTexts = ({ reasons }: Attitude): string[] =>
  [...reasons]
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
    .map(({ reason, amount }) => `${signedText(amount)} ${t(`attitude.${reason}`)}`);

export function rivalsScreen(story: StoryPack, onCommand: OnCommand, onClose: () => void): RivalsScreen {
  const element = el("dialog", { class: "city-screen", on: { close: onClose } });
  const kindName = (kind: OfferKind) => t(`rivals.kind.${kind}`, { days: TRUCE });

  const actions = (world: WorldState, viewer: FactionId, rival: FactionId): Node[] => {
    if (world.turn !== viewer) return [note(t("world.waiting"))];
    const name = factionName(story, rival);
    const labelled = (text: string, press: () => void, kind = "") => {
      const one = button(text, press, kind);
      one.setAttribute("aria-label", `${text}: ${name}`);
      return one;
    };
    const asked: Offer | undefined = world.offers.find(({ from, to }) => from === rival && to === viewer);
    if (asked) {
      return [
        el("p", {}, el("strong", {}, t("rivals.asked", { kind: kindName(asked.kind) }))),
        labelled(
          t("rivals.accept"),
          () => onCommand({ type: "answerOffer", from: rival, accept: true }),
          "primary",
        ),
        labelled(t("rivals.refuse"), () => onCommand({ type: "answerOffer", from: rival, accept: false })),
      ];
    }
    const kinds = (["truce", "peace"] as const).filter((kind) => !offerRefusal(world, rival, kind));
    const waits = world.offers.some(({ from, to }) => from === viewer && to === rival);
    return [
      ...(waits ? [note(t("rivals.waits"))] : []),
      ...kinds.map((kind) =>
        labelled(t(`rivals.offer.${kind}`), () => onCommand({ type: "offerTreaty", to: rival, kind })),
      ),
      ...(tributeRefusal(story, world, rival, TRIBUTE)
        ? []
        : [
            labelled(t("rivals.tribute", { money: amountsText(story, { [moneyOf(story)]: TRIBUTE }) }), () =>
              onCommand({ type: "payTribute", to: rival, amount: TRIBUTE }),
            ),
          ]),
      ...(isBreakable(world, rival)
        ? [labelled(t("rivals.break"), () => onCommand({ type: "breakTreaty", with: rival }))]
        : []),
    ];
  };

  const attitudeOf = (attitude: Attitude): Node[] => [
    el("p", {}, el("strong", {}, t("rivals.attitude", { value: signedText(attitude.value) }))),
    el("ul", { class: "facts" }, ...reasonTexts(attitude).map((text) => el("li", {}, text))),
    el("p", { class: "muted" }, t("rivals.thresholds", { truce: TRUCE_FROM, peace: PEACE_FROM })),
    el("p", { class: "muted" }, t("rivals.givesUp", { day: BEATEN.day })),
  ];

  return {
    element,
    show(world, viewer, attitudes, open) {
      if (!open) {
        if (element.open) element.close();
        return;
      }
      const others = world.factions.filter((faction) => faction !== viewer);
      fillDialog(
        element,
        dialogHeader(element, t("rivals.title")),
        ...others.map((rival) =>
          el(
            "section",
            {},
            el("h2", {}, factionName(story, rival)),
            el("p", {}, treatyText(world, viewer, rival)),
            el("div", { class: "end-actions" }, ...actions(world, viewer, rival)),
            ...(attitudes[rival]
              ? attitudeOf(attitudes[rival])
              : [el("p", { class: "muted" }, t("rivals.person"))]),
          ),
        ),
        el("p", { class: "muted" }, t("rivals.hint", { days: TRUCE })),
        el("p", { class: "muted" }, t("rivals.tributeHint", { points: TRIBUTE / POINT, most: MOST_GIFT })),
      );
    },
  };
}
