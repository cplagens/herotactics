// Frame around the battlefield: order bar above, actions, preview and log beside it. Everything can be done with
// these buttons alone, so keyboard and screen reader do not need the board.

import type { Foreseen } from "../../core/battle/foresee.ts";
import { type BattleState, findSquad, isStanding, type Squad } from "../../core/battle/state.ts";
import type { GameEvent } from "../../core/commands.ts";
import { type Hex, hexKey, sameHex } from "../../core/hex.ts";
import { heroDef, spellDef, unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { Refusal, SessionView } from "../../session/session.ts";
import type { BattleDef, StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { describeField } from "../fieldPanel.ts";
import { backLink } from "../practiceScreen.ts";
import { type Turn, turnButtons } from "../turnButtons.ts";
import { type Action, BASIC, commandsOf, sameAction } from "./choice.ts";
import { eventText, foreseenText } from "./eventText.ts";
import { unitName } from "./names.ts";
import { orderBar, type Portraits } from "./orderBar.ts";
import { abilityText, skillTexts, squadFacts } from "./squadText.ts";

export type BattleHandlers = {
  readonly onAction: (action: Action) => void;
  readonly onInspect: (hex: Hex) => void;
  readonly onNext: () => void;
  readonly onAdvise: () => void;
  readonly onConfirm: () => void;
  readonly onUndo: () => void;
  readonly onEndTurn: () => void;
  readonly onAgain: () => void;
  readonly onSpeed: (speed: Speed) => void;
  /** The AI shall take over the own side, or give it back. */
  readonly onAutomatic: () => void;
  readonly onTurn: (by: Turn) => void;
};

/** How fast events are played, 0 = not at all. */
export type Speed = 0 | 1 | 2;
const NEXT_SPEED = { 1: 2, 2: 0, 0: 1 } as const;

/** What the panel explains. `events`: what the chosen command would do. */
export type Info =
  | { readonly kind: "hint" }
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
    }
  /** The AI looks for a suggestion, or suggests to end the turn. */
  | { readonly kind: "advising" | "adviseEnd" }
  | { readonly kind: "hex"; readonly hex: Hex; readonly refusal: Refusal | null };

export type BattleScreen = {
  readonly element: HTMLElement;
  readonly boardArea: HTMLElement;
  /** A step of the game, once its events have been told. */
  readonly update: (view: SessionView) => void;
  readonly tell: (battle: BattleState, events: readonly GameEvent[]) => void;
  /** The last command was taken back. */
  readonly tellUndone: () => void;
  readonly setAutomatic: (on: boolean) => void;
  /** Something else was chosen, the game is the same. */
  readonly choose: (action: Action, info: Info) => void;
};

/** More than a round of a large battle; older lines are of no use during one. */
const MAX_LOG = 40;

export function battleScreen(
  story: StoryPack,
  def: BattleDef,
  letters: ReadonlyMap<string, string>,
  portraits: Portraits,
  startSpeed: Speed,
  handlers: BattleHandlers,
): BattleScreen {
  const boardArea = el("div", {
    class: "board-area",
    attrs: { role: "img", "aria-label": t("battle.board") },
  });
  const order = orderBar(story, letters, portraits, handlers.onInspect);
  const heading = el("h2");
  const actions = el("div", { class: "battle-actions" });
  const info = el("div", { class: "battle-info", attrs: { "aria-live": "polite" } });
  const log = el("ol", { class: "battle-log muted", attrs: { role: "log", "aria-label": t("battle.log") } });
  const next = button(t("battle.next"), handlers.onNext);
  const advise = button(t("battle.advise"), handlers.onAdvise);
  const confirm = button(t("battle.confirm"), handlers.onConfirm, "primary");
  const undo = button(t("battle.undo"), handlers.onUndo);
  const end = button(t("battle.endTurn"), handlers.onEndTurn);
  const again = button(t("battle.again"), handlers.onAgain, "primary");
  let speed = startSpeed;
  const pace = button("", () => {
    speed = NEXT_SPEED[speed];
    drawPace();
    handlers.onSpeed(speed);
  });
  const automatic = button(t("battle.automatic"), handlers.onAutomatic);
  automatic.setAttribute("aria-pressed", "false");
  const drawPace = () => {
    const text = t(`battle.speed.${speed}`);
    const name = t("battle.speed", { speed: text });
    pace.textContent = text;
    pace.setAttribute("aria-label", name);
    pace.title = name;
  };
  drawPace();
  const buttons = el("div", { class: "battle-buttons" }, next, confirm, advise, undo, end);

  const element = el(
    "div",
    { class: "battle-screen" },
    el(
      "header",
      { class: "battle-header" },
      backLink(story, def),
      el("h1", { class: "visually-hidden" }, storyText(story.texts, `battle.${def.id}`)),
      order.element,
      automatic,
      pace,
    ),
    el("div", { class: "board-frame" }, boardArea, turnButtons(handlers.onTurn)),
    el(
      "section",
      { class: "battle-side" },
      heading,
      actions,
      el("div", { class: "battle-text", attrs: { tabindex: 0 } }, info, log),
      buttons,
    ),
  );

  let view: SessionView | null = null;
  let toggles: { readonly action: Action; readonly element: HTMLElement }[] = [];

  const drawActions = (battle: BattleState, legal: SessionView["legal"]) => {
    const squad = findSquad(battle, battle.active);
    const choices: { action: Action; name: string }[] = [];
    if (squad && !battle.winner) {
      (unitDef(story, squad.unit).abilities ?? []).forEach((ability, index) => {
        const name = t(`ability.${ability.use}`);
        const turns = squad.reload[index] ?? 0;
        choices.push({
          action: { kind: "ability", ability: index },
          name: turns > 0 ? t("battle.reload", { name, turns }) : name,
        });
      });
      for (const spell of heroDef(story, squad.unit)?.spells ?? []) {
        const name = storyText(story.texts, `spell.${spell}`);
        const { cost } = spellDef(story, spell);
        choices.push({ action: { kind: "spell", spell }, name: t("battle.cost", { name, cost }) });
      }
    }
    toggles = choices.map(({ action, name }) => {
      // Stays usable without a target: the panel then still says what it does
      const quiet = commandsOf(action, legal).length === 0 ? "quiet" : "";
      return { action, element: button(name, () => handlers.onAction(action), quiet) };
    });
    actions.replaceChildren(...toggles.map((toggle) => toggle.element));
  };

  const infoOf = (battle: BattleState, action: Action, shown: Info): Node[] => {
    if (battle.winner) {
      const side = storyText(story.texts, `faction.${battle.sides[battle.winner]}`);
      return [el("p", {}, el("strong", {}, t("event.battleEnded", { side })))];
    }
    if (shown.kind === "preview") {
      const told = (events: readonly Foreseen[]) =>
        lines(events.map((event) => foreseenText(story, battle, event)));
      const { events, followUp, target } = shown;
      return [
        ...(followUp ? [el("p", {}, el("strong", {}, t("battle.advised")))] : []),
        told(events),
        ...(followUp && followUp.length > 0 ? [el("p", {}, t("battle.then")), told(followUp)] : []),
        ...(target ? squadInfo(story, target) : []),
      ];
    }
    if (shown.kind === "hex") {
      const reason = shown.refusal ? [el("p", {}, t(`reason.${shown.refusal}`))] : [];
      return [...reason, ...hexInfo(story, battle, shown.hex)];
    }
    if (shown.kind === "automatic") return [el("p", { class: "muted" }, t("battle.automaticOn"))];
    if (shown.kind === "playing") return [el("p", { class: "muted" }, t("battle.playing"))];
    if (shown.kind === "advising") return [el("p", { class: "muted" }, t("battle.advising"))];
    if (shown.kind === "adviseEnd") return [el("p", {}, el("strong", {}, t("battle.adviseEnd")))];
    if (shown.kind === "waiting") return [el("p", { class: "muted" }, t("battle.waiting"))];
    return [el("p", { class: "muted" }, actionText(story, battle, action) ?? t("battle.hint"))];
  };

  /** Newest first, so that it is in sight without scrolling. */
  const addLine = (text: string) => {
    log.prepend(el("li", {}, text));
    while (log.childElementCount > MAX_LOG) log.lastElementChild?.remove();
  };

  return {
    element,
    boardArea,
    update(latest) {
      view = latest;
      const { battle } = latest.state;
      if (!battle) return;
      order.update(battle);
      const active = findSquad(battle, battle.active);
      const round = t("battle.round", { round: battle.round });
      heading.textContent = active && !battle.winner ? `${unitName(story, active.unit)} · ${round}` : round;
      drawActions(battle, latest.legal);
      if (battle.winner && !again.isConnected) {
        buttons.replaceChildren(again);
        again.focus();
      }
    },
    tell(battle, events) {
      for (const event of events) addLine(eventText(story, battle, event));
    },
    // A line of its own instead of removing one: a screen reader announces only what is added
    tellUndone: () => addLine(t("battle.undone")),
    setAutomatic: (on) => automatic.setAttribute("aria-pressed", String(on)),
    choose(action, shown) {
      const battle = view?.state.battle;
      if (!view || !battle) return;
      for (const toggle of toggles) {
        toggle.element.setAttribute("aria-pressed", String(sameAction(toggle.action, action)));
      }
      // Not `disabled`: that would take the focus away from whoever just pressed the button
      const playing = shown.kind === "playing";
      // One button for both: the focus stays, and Enter skips what Enter has started
      confirm.textContent = t(playing ? "battle.skip" : "battle.confirm");
      confirm.setAttribute("aria-disabled", String(!playing && shown.kind !== "preview"));
      const busy = playing || shown.kind === "automatic";
      next.setAttribute("aria-disabled", String(busy || commandsOf(action, view.legal).length === 0));
      const idle = busy || shown.kind === "advising" || view.legal.length === 0;
      advise.setAttribute("aria-disabled", String(idle));
      undo.setAttribute("aria-disabled", String(busy || !view.canUndo));
      end.setAttribute("aria-disabled", String(busy || view.legal.length === 0));
      info.replaceChildren(...infoOf(battle, action, shown));
    },
  };
}

function button(text: string, onPress: () => void, extra = ""): HTMLButtonElement {
  // The second click of a double click would hit whatever the first one brought up
  const click = (event: Event) => {
    if (!(event instanceof MouseEvent) || event.detail <= 1) onPress();
  };
  return el("button", { class: `button ${extra}`.trim(), attrs: { type: "button" }, on: { click } }, text);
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
    el("p", { class: "muted" }, t("squad.reach")),
  ];
}

function hexInfo(story: StoryPack, battle: BattleState, hex: Hex): Node[] {
  const field = battle.board[hexKey(hex)];
  if (!field) return [];
  const ground = describeField(story, field);
  const squad = battle.squads.find((candidate) => isStanding(candidate) && sameHex(candidate.hex, hex));
  return [
    ...(squad ? squadInfo(story, squad) : []),
    el("p", {}, el("strong", {}, ground.name)),
    facts(ground.facts),
  ];
}
