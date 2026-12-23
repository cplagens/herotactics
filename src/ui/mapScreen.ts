// Frame around the map: Phaser draws into `mapArea`, everything with text lies over it as HTML.
import type { Field } from "../core/map.ts";
import { storyText, t } from "../i18n/i18n.ts";
import type { MapDef, StoryPack } from "../story/types.ts";
import { el } from "./el.ts";
import { fieldPanel } from "./fieldPanel.ts";
import { practiceBattles } from "./practiceScreen.ts";
import { battleHash, practiceHash, worldHash } from "./route.ts";
import { type Turn, turnButtons } from "./turnButtons.ts";

export type MapScreen = {
  readonly element: HTMLElement;
  readonly mapArea: HTMLElement;
  readonly showField: (field: Field | null) => void;
};

export function mapScreen(story: StoryPack, map: MapDef, onTurn: (by: Turn) => void): MapScreen {
  const mapArea = el("div", { class: "map-area", attrs: { role: "img", "aria-label": t("map.view") } });
  const panel = fieldPanel(story);
  const element = el(
    "div",
    { class: "map-screen" },
    mapArea,
    el(
      "header",
      { class: "map-header" },
      el("a", { class: "button", attrs: { href: "#" } }, t("map.back")),
      el("h1", { class: "panel" }, storyText(story.texts, `map.${map.id}`)),
      ...story.worlds.map(({ id }) =>
        el(
          "a",
          { class: "button primary", attrs: { href: worldHash(story.id, id) } },
          t("map.world", { name: storyText(story.texts, `world.${id}`) }),
        ),
      ),
      ...(practiceBattles(story).length > 0
        ? [el("a", { class: "button", attrs: { href: practiceHash(story.id) } }, t("practice.title"))]
        : []),
      ...story.battles
        .filter(({ practice }) => !practice)
        .map(({ id }) =>
          el(
            "a",
            { class: "button", attrs: { href: battleHash(story.id, id) } },
            t("map.battle", { name: storyText(story.texts, `battle.${id}`) }),
          ),
        ),
    ),
    panel.element,
    turnButtons(onTurn),
  );
  return { element, mapArea, showField: panel.show };
}
