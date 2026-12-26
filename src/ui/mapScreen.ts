// Frame around the map: Phaser draws into `mapArea`, everything with text lies over it as HTML.
import type { Field } from "../core/map.ts";
import { worldsOf } from "../core/rules.ts";
import { storyText, t } from "../i18n/i18n.ts";
import type { MapDef, StoryPack } from "../story/types.ts";
import { boardArea } from "./boardArea.ts";
import { el } from "./el.ts";
import { fieldPanel } from "./fieldPanel.ts";
import { openBattles, practiceBattles, puzzlesLink } from "./practiceScreen.ts";
import { battleHash, ladderHash, practiceHash, saveHash, savesHash, worldHash } from "./route.ts";
import { type Turn, turnButtons } from "./turnButtons.ts";

export type MapScreen = {
  readonly element: HTMLElement;
  readonly mapArea: HTMLElement;
  readonly showField: (field: Field | null) => void;
};

/** `running`: the game played last, null if there is none to go on with. */
export function mapScreen(
  story: StoryPack,
  map: MapDef,
  running: { readonly id: string; readonly day: number } | null,
  onTurn: (by: Turn) => void,
): MapScreen {
  const link = (href: string, text: string, extra = "") =>
    el("a", { class: `button ${extra}`.trim(), attrs: { href } }, text);
  const view = boardArea(t("map.view"), "map-area");
  const panel = fieldPanel(story);
  const element = el(
    "div",
    { class: "map-screen" },
    ...view.parts,
    el(
      "header",
      { class: "map-header" },
      link("#", t("map.back")),
      el("h1", { class: "panel" }, storyText(story.texts, `map.${map.id}`)),
      ...(running
        ? [link(saveHash(story.id, running.id), t("map.continue", { day: running.day }), "primary")]
        : []),
      ...worldsOf(story).map(({ id }) => {
        const name = storyText(story.texts, `world.${id}`);
        return link(worldHash(story.id, id), t("map.world", { name }), running ? "" : "primary");
      }),
      ...(story.ladders ?? []).map(({ id }) =>
        link(ladderHash(story.id, id), storyText(story.texts, `ladder.${id}`)),
      ),
      ...(worldsOf(story).length > 0 ? [link(savesHash(story.id), t("saves.title"))] : []),
      ...(practiceBattles(story).length > 0 ? [link(practiceHash(story.id), t("practice.title"))] : []),
      ...puzzlesLink(story),
      ...openBattles(story).map(({ id }) =>
        link(battleHash(story.id, id), t("map.battle", { name: storyText(story.texts, `battle.${id}`) })),
      ),
    ),
    panel.element,
    turnButtons(onTurn),
  );
  return { element, mapArea: view.area, showField: panel.show };
}
