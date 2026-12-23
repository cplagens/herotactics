// What the panel beside the board explains: the preview, a hex with its squad, or what to do next.
import type { Foreseen } from "../../core/battle/foresee.ts";
import { type BattleState, findSquad, isStanding, type Squad } from "../../core/battle/state.ts";
import { type Hex, hexKey, sameHex } from "../../core/hex.ts";
import { spellDef, unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { Refusal } from "../../session/session.ts";
import type { StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { describeField } from "../fieldPanel.ts";
import { MORE } from "../hudCard.ts";
import { type Action, BASIC, sameAction } from "./choice.ts";
import { foreseenText } from "./eventText.ts";
import { unitName } from "./names.ts";
import { type ReportEntry, reportText } from "./reportText.ts";
import { abilityText, skillTexts, squadFacts } from "./squadText.ts";

/** With a second tap, by letting go of the figure, or with a click of the mouse that points there already. */
export type Confirming = "tap" | "drop" | "click";

/** What the panel explains. `events`: what the chosen command would do. */
export type Info =
  /** The battle is over. Without a report the AI is still working on it. */
  | { readonly kind: "ended"; readonly report: readonly ReportEntry[] | null }
  /** `known`: the player knows how to move, so it is only said in the unfolded card. */
  | { readonly kind: "hint"; readonly known: boolean }
  /** Events are still being played. "Do it" then skips them. */
  | { readonly kind: "playing" }
  /** The AI plays for the viewer. */
  | { readonly kind: "automatic" }
  /** Someone else is thinking about their turn. */
  | { readonly kind: "waiting" }
  | {
      readonly kind: "preview";
      readonly events: readonly Foreseen[];
      /** Set if the AI has suggested it: what it would do right after. */
      readonly followUp: readonly Foreseen[] | null;
      /** The squad it is aimed at. */
      readonly target: Squad | null;
      /** The turn is over with it (`now`), or right after it, because nothing would be left to do (`then`). */
      readonly ends: "now" | "then" | null;
      /** How the player gets it done from here. */
      readonly by: Confirming;
    }
  /** The AI looks for a suggestion, or suggests something without a target. */
  | { readonly kind: "advising" | "adviseEnd" | "adviseDefend" | "adviseWait" }
  | { readonly kind: "hex"; readonly hex: Hex; readonly refusal: Refusal | null };

export function infoOf(story: StoryPack, battle: BattleState, action: Action, shown: Info): Node[] {
  if (battle.winner) {
    const side = storyText(story.texts, `faction.${battle.sides[battle.winner]}`);
    const report = shown.kind === "ended" ? shown.report : null;
    return [
      el("p", {}, el("strong", {}, t("report.ended", { side, round: battle.round }))),
      ...(report ? reportText(story, report) : [el("p", { class: "muted" }, t("report.pending"))]),
    ];
  }
  if (shown.kind === "preview") {
    const told = (events: readonly Foreseen[]) =>
      lines(events.map((event) => foreseenText(story, battle, event)));
    const { events, followUp, target, ends, by } = shown;
    return [
      ...(followUp ? [el("p", {}, el("strong", {}, t("battle.advised")))] : []),
      ...(events.length > 0 ? [told(events)] : []),
      ...(ends ? [el("p", {}, el("strong", {}, t(`battle.ends.${ends}`)))] : []),
      ...(followUp && followUp.length > 0 ? [el("p", {}, t("battle.then")), told(followUp)] : []),
      ...(ends === "now" ? [] : [el("p", { class: "muted" }, t(`battle.by.${by}`))]),
      ...(target ? [el("div", { class: MORE }, ...squadInfo(story, target))] : []),
    ];
  }
  if (shown.kind === "hex") {
    const reason = shown.refusal ? [el("p", {}, t(`reason.${shown.refusal}`))] : [];
    return [...reason, ...hexInfo(story, battle, shown.hex)];
  }
  if (shown.kind === "automatic") return [el("p", { class: "muted" }, t("battle.automaticOn"))];
  if (shown.kind === "playing") return [el("p", { class: "muted" }, t("battle.playing"))];
  if (shown.kind === "advising") return [el("p", { class: "muted" }, t("battle.advising"))];
  if (shown.kind === "adviseEnd" || shown.kind === "adviseDefend" || shown.kind === "adviseWait") {
    return [el("p", {}, el("strong", {}, t(`battle.${shown.kind}`)))];
  }
  if (shown.kind === "waiting") return [el("p", { class: "muted" }, t("battle.waiting"))];
  const ability = actionText(story, battle, action);
  return [
    el(
      "p",
      { class: ability === null && shown.kind === "hint" && shown.known ? `muted ${MORE}` : "muted" },
      ability ?? t(battle.moved ? "battle.hintMoved" : "battle.hint"),
    ),
  ];
}

const lines = (texts: readonly string[]): HTMLElement =>
  el("ul", {}, ...texts.map((text) => el("li", {}, text)));

function actionText(story: StoryPack, battle: BattleState, action: Action): string | null {
  const squad = findSquad(battle, battle.active);
  if (!squad || sameAction(action, BASIC)) return null;
  const { abilities = [], range } = unitDef(story, squad.unit);
  const def =
    action.kind === "ability"
      ? abilities[action.ability]
      : action.kind === "spell"
        ? spellDef(story, action.spell)
        : undefined;
  return def ? abilityText(story, def, range) : null;
}

const facts = (list: readonly string[]): HTMLElement =>
  el("ul", { class: "facts" }, ...list.map((fact) => el("li", {}, fact)));

/** Values, what it can do, and what the marks on the board mean. */
function squadInfo(story: StoryPack, squad: Squad): Node[] {
  return [
    el("p", {}, el("strong", {}, unitName(story, squad.unit))),
    facts(squadFacts(story, squad)),
    lines(skillTexts(story, squad.unit)),
    el("p", { class: `muted ${MORE}` }, t("squad.reach")),
  ];
}

function hexInfo(story: StoryPack, battle: BattleState, hex: Hex): Node[] {
  const field = battle.board[hexKey(hex)];
  if (!field) return [];
  const ground = describeField(story, field);
  const squad = battle.squads.find((candidate) => isStanding(candidate) && sameHex(candidate.hex, hex));
  return [
    ...(squad ? squadInfo(story, squad) : []),
    el(
      "div",
      // Beside a squad the ground is a minor matter
      { class: squad ? MORE : "" },
      el("p", {}, el("strong", {}, ground.name)),
      facts(ground.facts),
    ),
  ];
}
