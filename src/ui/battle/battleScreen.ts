// What lies over the battlefield: menu and order above, a card with the preview and the actions below. Everything can
// be done with buttons alone, so keyboard and screen reader do not need the board; those for them show on focus.

import { orderOf } from "../../core/battle/orders.ts";
import { type BattleState, findSquad } from "../../core/battle/state.ts";
import type { BattleEvent } from "../../core/commands.ts";
import type { Hex } from "../../core/hex.ts";
import { heroDef, spellDef, unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { SessionView } from "../../session/session.ts";
import type { StoryPack } from "../../story/types.ts";
import { boardArea } from "../boardArea.ts";
import { button, enable } from "../button.ts";
import { type Channel, channelRow } from "../channelRow.ts";
import { el } from "../el.ts";
import { hudCard } from "../hudCard.ts";
import { keyList, withKey } from "../keys.ts";
import { menu } from "../menu.ts";
import { type Turn, turnButtons } from "../turnButtons.ts";
import { boonPanel } from "./boonPanel.ts";
import { type Action, commandsOf, sameAction } from "./choice.ts";
import { circleBar } from "./circleBar.ts";
import { eventText } from "./eventText.ts";
import { type Info, infoOf } from "./infoText.ts";
import { fullName, type Names } from "./names.ts";
import { orderBar, type Portraits } from "./orderBar.ts";
import { puzzleBar } from "./puzzleBar.ts";
import { waveBar } from "./waveBar.ts";

export type BattleHandlers = {
  readonly onAction: (action: Action) => void;
  readonly onInspect: (hex: Hex) => void;
  readonly onNext: () => void;
  readonly onAdvise: () => void;
  readonly onConfirm: () => void;
  readonly onUndo: () => void;
  /** Something that an army gets between two waves. */
  readonly onBoon: (boon: string) => void;
  /** Sends one of the commands that need no target. */
  readonly onPlain: (type: "wait" | "endTurn" | "retreat") => void;
  /** The battle is decided, and the player has seen enough. */
  readonly onDone: () => void;
  readonly onSpeed: (speed: Speed) => void;
  readonly onDetail: (detail: Detail) => void;
  /** The AI shall take over the own side, or give it back. */
  readonly onAutomatic: () => void;
  readonly onTurn: (by: Turn) => void;
};

/** How fast events are played, 0 = not at all. */
export type Speed = 0 | 0.5 | 1 | 2;
/** How much the picture may cost the device. */
export type Detail = "auto" | "rich" | "plain";
const NEXT_DETAIL = { auto: "rich", rich: "plain", plain: "auto" } as const;
const NEXT_SPEED = { 0.5: 1, 1: 2, 2: 0, 0: 0.5 } as const;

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

export function battleScreen(
  pack: StoryPack,
  frame: Pick<Names, "called" | "note"> & {
    readonly title: string;
    readonly back: HTMLElement;
    readonly done: string;
    readonly lost?: string;
  },
  letters: ReadonlyMap<string, string>,
  portraits: Portraits,
  /** `sound`, `music`: null if there is nothing to hear. `detail`: null if there is nothing to choose. */
  start: {
    readonly speed: Speed;
    readonly sound: Channel | null;
    readonly music: Channel | null;
    readonly detail: Detail | null;
  },
  handlers: BattleHandlers,
): BattleScreen {
  const { called, note } = frame;
  const story = { ...pack, ...(called && { called }), ...(note && { note }) };
  const board = boardArea(t("battle.board"));
  const order = orderBar(story, letters, portraits, handlers.onInspect);
  const circle = circleBar(story);
  const wave = waveBar();
  const puzzle = puzzleBar();
  const boons = boonPanel(story, handlers.onBoon);
  const heading = el("h2");
  const card = hudCard(heading);
  const next = withKey(button(t("battle.next"), handlers.onNext, "by-key"), "N");
  const advise = withKey(button(t("battle.advise"), handlers.onAdvise), "H");
  const confirm = button(t("battle.confirm"), handlers.onConfirm, "primary by-key");
  const undo = withKey(button(t("battle.undo"), handlers.onUndo), "Z");
  const wait = withKey(
    button(t("battle.wait"), () => handlers.onPlain("wait")),
    "W",
  );
  const end = withKey(
    button(t("battle.endTurn"), () => handlers.onPlain("endTurn")),
    "D",
  );
  const retreat = retreatQuestion(() => {
    extras.close();
    handlers.onPlain("retreat");
  });
  const done = withKey(button(frame.done, handlers.onDone, "primary"), "Enter");
  let { speed } = start;
  const pace = button("", () => {
    speed = NEXT_SPEED[speed];
    drawPace();
    handlers.onSpeed(speed);
  });
  withKey(pace, "T");
  const automatic = withKey(button(t("battle.automatic"), handlers.onAutomatic), "A");
  automatic.setAttribute("aria-pressed", "false");
  // The way back must be in sight
  const takeOver = button(t("battle.takeOver"), handlers.onAutomatic, "primary");
  takeOver.hidden = true;
  const drawPace = () => {
    const text = t(`battle.speed.${speed}`);
    const name = t("battle.speed", { speed: text });
    pace.textContent = text;
    pace.setAttribute("aria-label", name);
    pace.title = name;
  };
  drawPace();
  let detail = start.detail ?? "auto";
  const looks = button("", () => {
    detail = NEXT_DETAIL[detail];
    drawLooks();
    handlers.onDetail(detail);
  });
  const drawLooks = () => {
    looks.textContent = t("battle.detail", { detail: t(`battle.detail.${detail}`) });
  };
  drawLooks();
  looks.hidden = start.detail === null;
  const staying = el(
    "div",
    { class: "menu-items-stay", attrs: { "data-stay": true } },
    pace,
    channelRow(start.sound, t("battle.sound"), "M"),
    channelRow(start.music, t("music.title"), "J"),
    looks,
  );
  const buttons = el("div", { class: "battle-buttons" }, next, confirm, takeOver, undo, wait, end);
  const element = el("div", { class: "battle-screen" }, ...board.parts);
  const keys = keyList();
  const extras = menu(element, advise, automatic, staying, keys.opener, retreat.element, frame.back);
  element.append(
    el(
      "header",
      { class: "battle-header" },
      extras.element,
      el("h1", { class: "visually-hidden" }, frame.title),
      order.element,
    ),
    circle.element,
    wave.element,
    puzzle.element,
    boons.element,
    // In sight: figures hide each other, so this is needed all the time
    turnButtons(handlers.onTurn),
    el("div", { class: "hud-bottom" }, card.element, buttons),
    keys.dialog,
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
    // The one whose turn it is, also if somebody else looks at it: what the enemy still has is no secret
    const giver = squad && orderOf(story, battle, squad.side);
    if (squad && giver && battle.orders[squad.side] > 0 && !battle.winner) {
      choices.push({
        action: { kind: "order" },
        name: storyText(story.texts, `order.${giver.id}`),
      });
    }
    for (const { element } of toggles) element.remove();
    toggles = choices.map(({ action, name }, index) => {
      // Stays usable without a target: the panel then still says what it does
      const quiet = commandsOf(story, battle, action, legal).length === 0 ? "quiet" : "";
      const toggle = button(name, () => handlers.onAction(action), quiet);
      if (action.kind === "order") toggle.classList.add("order");
      return { action, element: withKey(toggle, action.kind === "order" ? "B" : String(index + 1)) };
    });
    wait.before(...toggles.map((toggle) => toggle.element));
  };

  return {
    element,
    boardArea: board.area,
    update(latest) {
      view = latest;
      const { battle } = latest.state;
      if (!battle) return;
      order.update(battle);
      circle.update(battle);
      wave.update(battle);
      puzzle.update(battle);
      // The AI looks for a good turn and not for the solution: it would only mislead
      advise.hidden = automatic.hidden = battle.deadline !== null;
      const active = findSquad(battle, battle.active);
      const round = t("battle.round", { round: battle.round });
      heading.textContent = active && !battle.winner ? `${fullName(story, active)} · ${round}` : round;
      drawActions(battle, latest.legal);
      if (battle.winner && !done.isConnected) {
        if (frame.lost && battle.winner === "defender") done.textContent = frame.lost;
        buttons.replaceChildren(done);
        card.unfold();
        done.focus();
      }
    },
    tell(battle, events) {
      for (const event of events) card.tell(eventText(story, battle, event));
    },
    // A line of its own instead of removing one: a screen reader announces only what is added
    tellUndone: () => card.tell(t("battle.undone")),
    setAutomatic(on) {
      automatic.setAttribute("aria-pressed", String(on));
      takeOver.hidden = !on;
      for (const one of [wait, end, ...toggles.map((toggle) => toggle.element)]) one.hidden = on;
    },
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
      enable(confirm, playing || shown.kind === "preview");
      const busy = playing || shown.kind === "automatic";
      enable(next, !busy && commandsOf(story, battle, action, view.legal).length > 0);
      const idle = busy || shown.kind === "advising" || view.legal.length === 0;
      enable(advise, !idle);
      // First in its row, so nothing moves when it comes and goes
      const undoable = !busy && view.canUndo;
      if (!undoable && document.activeElement === undo) next.focus();
      undo.hidden = !undoable;
      const can = (type: string) => !busy && view?.legal.some((command) => command.type === type) === true;
      enable(wait, can("wait"));
      enable(end, can("endTurn"));
      end.textContent = t(battle.moved ? "battle.endTurn" : "battle.defend");
      retreat.offer(can("retreat"));
      card.show(...infoOf(story, battle, action, shown));
      boons.update(view, busy);
    },
  };
}

/** Asks once more, because nothing brings the battle back. */
function retreatQuestion(onRetreat: () => void) {
  const ask = button(t("battle.retreat"), () => element.replaceChildren(question), "quiet");
  const back = button(t("battle.retreatNo"), () => element.replaceChildren(ask));
  const question = el(
    "div",
    { class: "menu-items-stay" },
    el("p", {}, t("battle.retreatAsk")),
    button(t("battle.retreatYes"), onRetreat),
    back,
  );
  const element = el("div", { attrs: { "data-stay": true } }, ask);
  const offer = (possible: boolean) => {
    element.hidden = !possible;
    if (!possible) element.replaceChildren(ask);
  };
  offer(false);
  return { element, offer };
}
