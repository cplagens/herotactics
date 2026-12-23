// Frame around the battlefield: order bar above, actions, preview and log beside it. Everything can be done with
// these buttons alone, so keyboard and screen reader do not need the board.

import { type BattleState, findSquad } from "../../core/battle/state.ts";
import type { BattleEvent } from "../../core/commands.ts";
import type { Hex } from "../../core/hex.ts";
import { heroDef, spellDef, unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { SessionView } from "../../session/session.ts";
import type { BattleDef, StoryPack } from "../../story/types.ts";
import { el } from "../el.ts";
import { backLink } from "../practiceScreen.ts";
import { type Turn, turnButtons } from "../turnButtons.ts";
import { type Action, commandsOf, sameAction } from "./choice.ts";
import { eventText } from "./eventText.ts";
import { type Info, infoOf } from "./infoText.ts";
import { unitName } from "./names.ts";
import { orderBar, type Portraits } from "./orderBar.ts";

export type BattleHandlers = {
  readonly onAction: (action: Action) => void;
  readonly onInspect: (hex: Hex) => void;
  readonly onNext: () => void;
  readonly onAdvise: () => void;
  readonly onConfirm: () => void;
  readonly onUndo: () => void;
  /** Sends one of the commands that need no target. */
  readonly onPlain: (type: "wait" | "endTurn" | "retreat") => void;
  readonly onAgain: () => void;
  readonly onSpeed: (speed: Speed) => void;
  /** The AI shall take over the own side, or give it back. */
  readonly onAutomatic: () => void;
  readonly onTurn: (by: Turn) => void;
};

/** How fast events are played, 0 = not at all. */
export type Speed = 0 | 1 | 2;
const NEXT_SPEED = { 1: 2, 2: 0, 0: 1 } as const;

export type BattleScreen = {
  readonly element: HTMLElement;
  readonly boardArea: HTMLElement;
  /** A step of the game, once its events have been told. */
  readonly update: (view: SessionView) => void;
  readonly tell: (battle: BattleState, events: readonly BattleEvent[]) => void;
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
  const wait = button(t("battle.wait"), () => handlers.onPlain("wait"));
  const end = button(t("battle.endTurn"), () => handlers.onPlain("endTurn"));
  const retreat = retreatQuestion(() => handlers.onPlain("retreat"));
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
  const buttons = el("div", { class: "battle-buttons" }, next, confirm, advise, undo, wait, end);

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
      el("div", { class: "battle-text", attrs: { tabindex: 0 } }, info, retreat.element, log),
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
      const can = (type: string) => !busy && view?.legal.some((command) => command.type === type) === true;
      wait.setAttribute("aria-disabled", String(!can("wait")));
      end.setAttribute("aria-disabled", String(!can("endTurn")));
      end.textContent = t(battle.moved ? "battle.endTurn" : "battle.defend");
      retreat.offer(can("retreat") && shown.kind === "hint");
      info.replaceChildren(...infoOf(story, battle, action, shown));
    },
  };
}

/** Asks once more, because nothing brings the battle back. */
function retreatQuestion(onRetreat: () => void) {
  const ask = button(t("battle.retreat"), () => element.replaceChildren(question), "quiet");
  const back = button(t("battle.retreatNo"), () => element.replaceChildren(ask));
  const question = el(
    "div",
    { class: "battle-buttons" },
    el("p", {}, t("battle.retreatAsk")),
    button(t("battle.retreatYes"), onRetreat),
    back,
  );
  const element = el("div", { class: "battle-retreat" }, ask);
  const offer = (possible: boolean) => {
    element.hidden = !possible;
    if (!possible) element.replaceChildren(ask);
  };
  offer(false);
  return { element, offer };
}

function button(text: string, onPress: () => void, extra = ""): HTMLButtonElement {
  // The second click of a double click would hit whatever the first one brought up
  const click = (event: Event) => {
    if (!(event instanceof MouseEvent) || event.detail <= 1) onPress();
  };
  return el("button", { class: `button ${extra}`.trim(), attrs: { type: "button" }, on: { click } }, text);
}
