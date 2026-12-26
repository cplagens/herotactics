// What the panel beside the board explains: the preview, a hex with its squad, or what to do next.
import { isCaptain } from "../../core/battle/captain.ts";
import { captiveFor } from "../../core/battle/captive.ts";
import { ringAt } from "../../core/battle/closing.ts";
import { driftOf } from "../../core/battle/current.ts";
import { dropsAt, harmAt, mendAt } from "../../core/battle/effects.ts";
import type { Foreseen } from "../../core/battle/foresee.ts";
import { mistTurnsIn, sightNow } from "../../core/battle/mist.ts";
import { orderOf } from "../../core/battle/orders.ts";
import { awaits } from "../../core/battle/reserves.ts";
import { turningAt } from "../../core/battle/rhythm.ts";
import { growingAt } from "../../core/battle/spreading.ts";
import { type BattleState, findSquad, isStanding, type Squad } from "../../core/battle/state.ts";
import { strikesAt } from "../../core/battle/strikes.ts";
import { gustAt, gustHarm, isSheltered } from "../../core/battle/wind.ts";
import { type Hex, hexKey, sameHex } from "../../core/hex.ts";
import { obstacleDef, spellDef, unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { Refusal } from "../../session/session.ts";
import type { AbilityDef, StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { MORE } from "../hudCard.ts";
import { amountsText } from "../world/worldEventText.ts";
import { besideText } from "./besideText.ts";
import { type Action, healingOf } from "./choice.ts";
import { foreseenText } from "./eventText.ts";
import { groundAt, isStruck } from "./groundText.ts";
import { fullName, type Names, unitName } from "./names.ts";
import { type ReportEntry, reportText } from "./reportText.ts";
import { abilityText, orderText, skillTexts, squadFacts } from "./squadText.ts";

/** With a second tap, by letting go of the figure, or with a click of the mouse that points there already. */
export type Confirming = "tap" | "drop" | "click" | "press";

/** What the panel explains. `events`: what the chosen command would do. */
export type Info =
  /** The battle is over. Without a report the AI is still working on it. */
  | { readonly kind: "ended"; readonly report: readonly ReportEntry[] | null }
  /**
   * `known`: the player knows how to move, so it is only said in the unfolded card. `targets`: the chosen action can go
   * somewhere now.
   */
  | { readonly kind: "hint"; readonly known: boolean; readonly targets: boolean }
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
      /** The free hex that the squad is sent to. */
      readonly to: Hex | null;
      /** The turn is over with it (`now`), or right after it, because nothing would be left to do (`then`). */
      readonly ends: "now" | "then" | null;
      /** Health that it costs to end the turn where the squad goes. */
      readonly harm: number;
      /** Health that it brings to end the turn there. */
      readonly mends: number;
      /** The ground there does not hold any more: whoever ends the turn on it is lost. */
      readonly drops: boolean;
      /** Where a current takes the squad at the end of the turn, and what happens there. */
      readonly flow: readonly Foreseen[];
      /** How the player gets it done from here. */
      readonly by: Confirming;
    }
  /** The AI looks for a suggestion, or suggests something without a target. */
  | { readonly kind: "advising" | "adviseEnd" | "adviseDefend" | "adviseWait" }
  | { readonly kind: "hex"; readonly hex: Hex; readonly refusal: Refusal | null };

/** A story in which some squads have a name of their own. */
export type Told = StoryPack & Names;

export function infoOf(story: Told, battle: BattleState, action: Action, shown: Info): Node[] {
  if (battle.winner) {
    const side = storyText(story.texts, `faction.${battle.sides[battle.winner]}`);
    const report = shown.kind === "ended" ? shown.report : null;
    return [
      el("p", {}, el("strong", {}, t("report.ended", { side, round: battle.round }))),
      ...(report ? reportText(story, report) : [el("p", { class: "muted" }, t("report.pending"))]),
    ];
  }
  if (shown.kind === "preview") {
    const told = (events: readonly Foreseen[]) => foretold(story, battle, events);
    const { events, followUp, target, to, ends, harm, mends, drops, flow, by } = shown;
    const order =
      by === "press" && orderOf(story, battle, findSquad(battle, battle.active)?.side ?? "attacker");
    return [
      ...(order ? [el("p", {}, orderText(order))] : []),
      ...(followUp ? [el("p", {}, el("strong", {}, t("battle.advised")))] : []),
      ...(events.length > 0 ? [told(events)] : []),
      ...(ends ? [el("p", {}, el("strong", {}, t(`battle.ends.${ends}`)))] : []),
      ...warning(harm),
      ...drop(drops),
      ...current(story, battle, flow),
      ...promise(mends),
      ...(followUp && followUp.length > 0 ? [el("p", {}, t("battle.then")), told(followUp)] : []),
      ...(ends === "now" ? [] : [el("p", { class: "muted" }, t(`battle.by.${by}`))]),
      ...goalInfo(story, battle, to),
      ...(target ? [el("div", { class: MORE }, ...squadInfo(story, battle, target))] : []),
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
  if (shown.kind !== "hint") return [];
  const { known, targets } = shown;
  if (action.kind === "order") {
    const side = findSquad(battle, battle.active)?.side ?? "attacker";
    const order = orderOf(story, battle, side);
    const next = battle.orders[side] > 0 ? "order.nobody" : "reason.noOrder";
    return [
      ...(order ? [el("p", { class: "muted" }, orderText(order))] : []),
      el("p", {}, el("strong", {}, t(next))),
    ];
  }
  const def = chosenDef(story, battle, action);
  if (def) {
    const next = targets ? t("battle.pickTarget") : t(whyNoTarget(battle, action, def));
    return [el("p", { class: "muted" }, def.text), el("p", {}, el("strong", {}, next))];
  }
  const active = findSquad(battle, battle.active);
  return [
    ...(story.note ? [el("p", {}, story.note)] : []),
    ...besideText(story, battle, active),
    ...reservesText(story, battle),
    ...closingText(story, battle),
    ...strikesText(battle, active),
    ...turningText(story, battle, active),
    ...growingText(story, battle, active),
    ...windText(story, battle, active),
    ...mistText(battle),
    ...warning(active ? harmAt(story, battle, active.hex) : 0),
    ...drop(active !== undefined && dropsAt(story, battle, active.hex)),
    ...current(story, battle, driftOf(story, battle)),
    ...promise(active ? mendAt(story, battle, active.hex, active) : 0),
    // A healer comes up now and then: said every time
    ...(healingOf(story, battle) === null ? [] : [el("p", {}, t("battle.hintHeal"))]),
    el(
      "p",
      { class: known ? `muted ${MORE}` : "muted" },
      t(battle.moved ? "battle.hintMoved" : "battle.hint"),
    ),
  ];
}

const warning = (harm: number): HTMLElement[] =>
  harm > 0 ? [el("p", {}, el("strong", {}, t("battle.harm", { harm })))] : [];

const drop = (drops: boolean): HTMLElement[] =>
  drops ? [el("p", {}, el("strong", {}, t("battle.drops")))] : [];

const foretold = (story: Told, battle: BattleState, events: readonly Foreseen[]): HTMLElement =>
  lines(events.map((event) => foreseenText(story, battle, event)));

const current = (story: Told, battle: BattleState, flow: readonly Foreseen[]): HTMLElement[] =>
  flow.length === 0
    ? []
    : [el("p", {}, el("strong", {}, t("battle.carried"))), foretold(story, battle, flow)];

/** Who is still to come, one line for each side. Also for the line-up. */
export function reservesText(story: Told, battle: BattleState): HTMLElement[] {
  const { reserves } = battle;
  if (!reserves) return [];
  const sides = (["attacker", "defender"] as const).filter((side) => awaits(battle, side));
  return sides.map((side) => {
    const squads = reserves.squads.filter((one) => one.side === side).map((one) => fullName(story, one));
    const faction = storyText(story.texts, `faction.${battle.sides[side]}`);
    return el(
      "p",
      {},
      t("battle.reserves", { round: reserves.from, side: faction, squads: squads.join(", ") }),
    );
  });
}

/** Said a round before, while there is still time to leave. */
function closingText(story: StoryPack, battle: BattleState): HTMLElement[] {
  const round = battle.round + 1;
  if (!battle.closing || ringAt(story, battle, round).length === 0) return [];
  const terrain = storyText(story.texts, `terrain.${battle.closing.to}`);
  return [el("p", {}, el("strong", {}, t("battle.closing", { round, terrain })))];
}

/** Said for everybody in a line, and louder to whoever stands there. */
function strikesText(battle: BattleState, active: Squad | undefined): HTMLElement[] {
  const { strikes, round } = battle;
  if (!strikes || strikesAt(battle, round).length === 0) return [];
  const { harm } = strikes;
  return active && isStruck(battle, active.hex)
    ? [el("p", {}, el("strong", {}, t("battle.struck", { harm })))]
    : [el("p", { class: "muted" }, t("battle.strikes", { harm }))];
}

/** The same for ground that is about to change. */
function turningText(story: Told, battle: BattleState, active: Squad | undefined): HTMLElement[] {
  const turning = turningAt(story, battle, battle.round);
  const harm = turning[0]?.harm;
  if (harm === undefined) return [];
  return active && turning.some(({ hex }) => sameHex(hex, active.hex))
    ? [el("p", {}, el("strong", {}, t("battle.turned", { harm })))]
    : [el("p", { class: "muted" }, t("battle.turns", { harm }))];
}

/** And for what is about to grow there. */
function growingText(story: Told, battle: BattleState, active: Squad | undefined): HTMLElement[] {
  const growing = growingAt(story, battle, battle.round);
  const harm = growing[0]?.harm;
  if (harm === undefined) return [];
  return active && growing.some(({ hex }) => sameHex(hex, active.hex))
    ? [el("p", {}, el("strong", {}, t("battle.overgrown", { harm })))]
    : [el("p", { class: "muted" }, t("battle.grows", { harm }))];
}

/** While it lies there, and in the round before: then there is still time for a last long shot. */
function mistText(battle: BattleState): HTMLElement[] {
  const { mist, round } = battle;
  const rounds = mistTurnsIn(battle);
  if (!mist || rounds === null) return [];
  if (Number.isFinite(sightNow(battle)))
    return [el("p", {}, t("battle.mist", { hexes: mist.sight, round: round + rounds }))];
  return rounds === 1 ? [el("p", { class: "muted" }, t("battle.mistComes", { hexes: mist.sight }))] : [];
}

/** Which way it blows only the arrows on the board can say: everybody looks at it from another side. */
function windText(story: Told, battle: BattleState, active: Squad | undefined): HTMLElement[] {
  const to = gustAt(battle, battle.round);
  if (to === null || !battle.wind || !active) return [];
  const { force } = battle.wind;
  if (gustHarm(story, battle, active.hex, to) > 0)
    return [el("p", {}, el("strong", {}, t("battle.gustPeril")))];
  const text = isSheltered(battle, active.hex, to)
    ? t("battle.gustSafe")
    : t("battle.gust", { hexes: force });
  return [el("p", { class: "muted" }, text)];
}

const promise = (mends: number): HTMLElement[] =>
  mends > 0 ? [el("p", {}, el("strong", {}, t("battle.mends", { amount: mends })))] : [];

const lines = (texts: readonly string[]): HTMLElement =>
  el("ul", {}, ...texts.map((text) => el("li", {}, text)));

type Chosen = { readonly def: AbilityDef; readonly cost: number; readonly text: string };

/** The ability or spell behind the pressed button. */
function chosenDef(story: StoryPack, battle: BattleState, action: Action): Chosen | null {
  const squad = findSquad(battle, battle.active);
  if (!squad || action.kind === "basic" || action.kind === "order") return null;
  const { abilities = [], range } = unitDef(story, squad.unit);
  const spell = action.kind === "spell" ? spellDef(story, action.spell) : null;
  const def = action.kind === "ability" ? abilities[action.ability] : spell;
  return def ? { def, cost: spell?.cost ?? 0, text: abilityText(story, def, range) } : null;
}

function whyNoTarget(battle: BattleState, action: Action, { def, cost }: Chosen) {
  const squad = findSquad(battle, battle.active);
  if (action.kind === "ability" && squad?.reload[action.ability]) return "reason.reloading";
  if (squad && squad.power < cost) return "reason.noPower";
  return def.use === "heal" ? "battle.nobodyHurt" : "battle.noTarget";
}

const facts = (list: readonly string[]): HTMLElement =>
  el("ul", { class: "facts" }, ...list.map((fact) => el("li", {}, fact)));

/** Values, what it can do, and what the marks on the board mean. */
function squadInfo(story: Told, battle: BattleState, squad: Squad): Node[] {
  return [
    el("p", {}, el("strong", {}, fullName(story, squad))),
    ...(isCaptain(battle, squad) ? [el("p", {}, t("squad.captainInfo"))] : []),
    facts(squadFacts(story, squad)),
    lines(skillTexts(story, squad.unit)),
    el("p", { class: `muted ${MORE}` }, t("squad.reach")),
  ];
}

function obstacleInfo(story: StoryPack, battle: BattleState, id: string): Node[] {
  const { shelter, roll, blast, burns, breaks, crash, lever, loot, captive, fires } = obstacleDef(story, id);
  const side = findSquad(battle, battle.active)?.side ?? "attacker";
  const unit = captive && captiveFor(battle, side, captive);
  const nameOf = (terrain: string) => storyText(story.texts, `terrain.${terrain}`);
  const known = [
    ...(shelter ? [t("obstacle.shelter", { percent: shelter })] : []),
    ...(roll ? [t("obstacle.roll", { hexes: roll })] : []),
    ...(blast ? [t("obstacle.blast", { attack: blast.attack, radius: blast.radius })] : []),
    ...(blast?.burn ? [t("abilityInfo.burn", { ...blast.burn })] : []),
    ...(lever ? [t("obstacle.lever", { one: nameOf(lever[0]), other: nameOf(lever[1]) })] : []),
    ...(loot ? [t("obstacle.loot", { loot: amountsText(story, loot) })] : []),
    ...(captive && unit
      ? [t("obstacle.captive", { unit: unitName(story, unit), percent: captive.health })]
      : []),
    ...(fires ? [t("obstacle.fires", { attack: fires.attack, hexes: fires.reach })] : []),
    ...(burns ? [t("obstacle.burns", { ...burns })] : []),
    ...(breaks ? [t("obstacle.breaks")] : []),
    ...(crash ? [t("obstacle.crash", { harm: crash })] : []),
  ];
  return [
    el("p", {}, el("strong", {}, storyText(story.texts, `obstacle.${id}`))),
    facts(known.length > 0 ? known : [t("obstacle.blocks")]),
  ];
}

const paragraphs = (texts: readonly string[]): HTMLElement[] => texts.map((text) => el("p", {}, text));

function hexInfo(story: Told, battle: BattleState, hex: Hex): Node[] {
  const ground = groundAt(story, battle, hex);
  if (!ground) return [];
  const squad = battle.squads.find((candidate) => isStanding(candidate) && sameHex(candidate.hex, hex));
  const obstacle = battle.obstacles[hexKey(hex)];
  // Beside a squad the ground is a minor matter
  const minor = Boolean(squad || obstacle);
  return [
    ...(squad ? squadInfo(story, battle, squad) : []),
    ...(obstacle ? obstacleInfo(story, battle, obstacle) : []),
    ...(minor ? paragraphs(ground.notes) : []),
    el("div", { class: minor ? MORE : "" }, el("p", {}, el("strong", {}, ground.name)), facts(ground.facts)),
    // The name first: what follows is about it
    ...(minor ? [] : paragraphs(ground.notes)),
  ];
}

/** Where the squad would go. What happens to it there is part of the preview. */
function goalInfo(story: Told, battle: BattleState, hex: Hex | null): Node[] {
  const ground = hex && groundAt(story, battle, hex, true);
  if (!ground) return [];
  return [facts([ground.name, ...ground.facts]), ...paragraphs(ground.notes)];
}
