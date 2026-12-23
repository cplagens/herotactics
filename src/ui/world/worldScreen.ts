// What lies over the world map: menu, day and purse above, a card with what is chosen and the buttons below. Everything
// can be done with buttons alone, so keyboard and screen reader do not need the map; those for them show on focus.
import type { FactionId } from "../../core/state.ts";
import type { WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { button, enable } from "../button.ts";
import { el } from "../el.ts";
import { hudCard } from "../hudCard.ts";
import { menu } from "../menu.ts";
import { storyHash } from "../route.ts";
import { type Turn, turnButtons } from "../turnButtons.ts";
import { calendarText } from "./calendar.ts";
import { purseItems } from "./purse.ts";
import { type UnitPicture, type WorldInfo, worldInfo } from "./worldInfo.ts";

export type WorldHandlers = {
  readonly onGo: () => void;
  /** Goes through the places worth a visit. */
  readonly onNext: () => void;
  readonly onUndo: () => void;
  readonly onCity: () => void;
  readonly onHero: () => void;
  readonly onNextHero: () => void;
  readonly onRivals: () => void;
  readonly onSave: () => void;
  /** Another time limit. */
  readonly onClock: () => void;
  /** Shows or hides how far the ground will change. */
  readonly onCalendar: () => void;
  readonly onEndDay: () => void;
  readonly onTurn: (by: Turn) => void;
};

export type WorldShown = {
  readonly world: WorldState;
  readonly viewer: FactionId;
  readonly info: WorldInfo;
  /** Whether the map shows how far the ground will change. */
  readonly calendar: boolean;
  readonly can: {
    /** `attack`: guards wait at the end of the way, and the hero gets there today. `look`: they stand on a find. */
    readonly go: "walk" | "attack" | "look" | null;
    readonly undo: boolean;
    readonly act: boolean;
    readonly city: "useful" | "open" | null;
    /** `choice`: a skill can be learned. Null: the hero is away. */
    readonly hero: "choice" | "open" | null;
    /** There is another one to command. */
    readonly nextHero: boolean;
  };
};

export type WorldScreen = {
  readonly element: HTMLElement;
  readonly mapArea: HTMLElement;
  readonly show: (shown: WorldShown) => void;
  readonly tell: (text: string) => void;
  /** The time left for the turn, null without a limit, and the limit itself for the menu. */
  readonly clock: (left: string | null, urgent: boolean, limit: string) => void;
  /** Empties the log. */
  readonly forget: () => void;
};

/** Out of the game. It is saved and can be gone on with. */
export const leaveLink = ({ id }: StoryPack): HTMLElement =>
  el("a", { class: "button", attrs: { href: storyHash(id) } }, t("world.leave"));

export function worldScreen(
  story: StoryPack,
  id: string,
  picture: UnitPicture,
  handlers: WorldHandlers,
): WorldScreen {
  const mapArea = el("div", { class: "board-area", attrs: { role: "img", "aria-label": t("world.map") } });
  const day = el("strong", { class: "world-day" });
  const clock = el("span", {
    class: "world-clock",
    attrs: { role: "timer", "aria-label": t("clock.title") },
  });
  clock.hidden = true;
  const limits = button("", handlers.onClock);
  const calendar = button("", handlers.onCalendar, "calendar");
  calendar.title = t("world.cycleHint");
  const purse = el("ul", { class: "purse", attrs: { "aria-label": t("world.purse") } });
  const card = hudCard();
  const go = button(t("world.go"), handlers.onGo, "primary");
  const next = button(t("battle.next"), handlers.onNext, "by-key");
  const undo = button(t("battle.undo"), handlers.onUndo);
  const city = button(t("world.openCity"), handlers.onCity);
  const hero = button(t("world.openHero"), handlers.onHero);
  const nextHero = button(t("world.nextHero"), handlers.onNextHero);
  const endDay = button(t("world.endDay"), handlers.onEndDay);
  const element = el("div", { class: "battle-screen" }, mapArea);
  const extras = menu(
    element,
    button(t("rivals.title"), handlers.onRivals),
    button(t("world.save"), handlers.onSave),
    el("div", { attrs: { "data-stay": true } }, limits),
    el("div", { attrs: { "data-stay": true } }, turnButtons(handlers.onTurn)),
    leaveLink(story),
  );
  element.append(
    el(
      "header",
      { class: "battle-header" },
      extras.element,
      el("h1", { class: "visually-hidden" }, storyText(story.texts, `world.${id}`)),
      day,
      clock,
      calendar,
      purse,
    ),
    el(
      "div",
      { class: "hud-bottom" },
      card.element,
      el("div", { class: "battle-buttons" }, next, go, undo, city, hero, nextHero, endDay),
    ),
  );
  return {
    element,
    mapArea,
    show({ world, viewer, info: shown, calendar: marked, can }) {
      purse.replaceChildren(...purseItems(story, world, viewer));
      day.textContent = t("world.day", { day: world.day });
      const dates = calendarText(story, world);
      calendar.hidden = !dates;
      calendar.textContent = dates?.text ?? "";
      calendar.classList.toggle("urgent", dates?.urgent ?? false);
      calendar.setAttribute("aria-pressed", String(marked));
      card.show(...worldInfo(story, world, shown, picture, viewer));
      go.textContent = t(
        can.go === "attack" ? "world.attack" : can.go === "look" ? "world.look" : "world.go",
      );
      enable(go, can.go !== null);
      // Nothing on the map says that there is something to look at. To walk, whoever sees the map carries the hero.
      go.classList.toggle("by-key", can.go !== "look");
      enable(next, can.act);
      if (!can.undo && document.activeElement === undo) next.focus();
      undo.hidden = !can.undo;
      enable(endDay, can.act);
      enable(city, can.act && can.city !== null);
      enable(hero, can.act && can.hero !== null);
      nextHero.hidden = !can.nextHero;
      enable(nextHero, can.act);
      hero.classList.toggle("primary", can.act && can.hero === "choice");
      // Something can be begun there: easily forgotten while the hero is far away
      city.classList.toggle("primary", can.act && can.city === "useful");
    },
    clock(left, urgent, limit) {
      clock.hidden = left === null;
      if (clock.textContent !== left) clock.textContent = left;
      clock.classList.toggle("urgent", urgent);
      if (limits.textContent !== limit) limits.textContent = limit;
    },
    tell: card.tell,
    forget: card.forget,
  };
}
