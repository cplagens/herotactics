// Frame around the world map: the day above, what is chosen and the buttons beside it. Everything can be done with
// these buttons alone, so keyboard and screen reader do not need the map.
import type { FactionId } from "../../core/state.ts";
import type { WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { button, enable } from "../button.ts";
import { el } from "../el.ts";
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
  readonly onSave: () => void;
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
  };
};

export type WorldScreen = {
  readonly element: HTMLElement;
  readonly mapArea: HTMLElement;
  readonly show: (shown: WorldShown) => void;
  readonly tell: (text: string) => void;
};

const MAX_LOG = 30;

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
  const calendar = button("", handlers.onCalendar, "calendar");
  calendar.title = t("world.cycleHint");
  const purse = el("ul", { class: "purse", attrs: { "aria-label": t("world.purse") } });
  const info = el("div", { class: "battle-info", attrs: { "aria-live": "polite" } });
  const log = el("ol", { class: "battle-log muted", attrs: { role: "log", "aria-label": t("battle.log") } });
  const go = button(t("world.go"), handlers.onGo, "primary");
  const next = button(t("battle.next"), handlers.onNext);
  const undo = button(t("battle.undo"), handlers.onUndo);
  const city = button(t("world.openCity"), handlers.onCity);
  const hero = button(t("world.openHero"), handlers.onHero);
  const endDay = button(t("world.endDay"), handlers.onEndDay);
  const element = el(
    "div",
    { class: "battle-screen" },
    el(
      "header",
      { class: "battle-header" },
      leaveLink(story),
      el("h1", { class: "visually-hidden" }, storyText(story.texts, `world.${id}`)),
      day,
      calendar,
      purse,
      button(t("world.save"), handlers.onSave, "quiet"),
    ),
    el("div", { class: "board-frame" }, mapArea, turnButtons(handlers.onTurn)),
    el(
      "section",
      { class: "battle-side" },
      el("div", { class: "battle-text", attrs: { tabindex: 0 } }, info, log),
      el("div", { class: "battle-buttons" }, go, next, city, hero, undo, endDay),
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
      info.replaceChildren(...worldInfo(story, world, shown, picture, viewer));
      go.textContent = t(
        can.go === "attack" ? "world.attack" : can.go === "look" ? "world.look" : "world.go",
      );
      enable(go, can.go !== null);
      enable(next, can.act);
      enable(undo, can.undo);
      enable(endDay, can.act);
      enable(city, can.act && can.city !== null);
      enable(hero, can.act && can.hero !== null);
      hero.classList.toggle("primary", can.act && can.hero === "choice");
      // Something can be begun there: easily forgotten while the hero is far away
      city.classList.toggle("primary", can.act && can.city === "useful");
    },
    tell(text) {
      log.prepend(el("li", {}, text));
      while (log.childElementCount > MAX_LOG) log.lastElementChild?.remove();
    },
  };
}
