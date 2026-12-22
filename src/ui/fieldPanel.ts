// What is on the picked hex. Stays in place while nothing is picked and then says what to do.
import type { Field } from "../core/map.ts";
import { storyText, t } from "../i18n/i18n.ts";
import type { StoryPack } from "../story/types.ts";
import { el } from "./el.ts";

export type FieldInfo = { readonly name: string; readonly facts: readonly string[] };

export function describeField(story: Pick<StoryPack, "terrain" | "texts">, field: Field): FieldInfo {
  const terrain = story.terrain.find(({ id }) => id === field.terrain);
  const cost = terrain?.moveCost ?? null;
  return {
    name: storyText(story.texts, `terrain.${field.terrain}`),
    facts: [
      t("field.height", { height: field.height }),
      cost === null ? t("field.blocked") : t("field.moveCost", { cost }),
    ],
  };
}

export type FieldPanel = { readonly element: HTMLElement; readonly show: (field: Field | null) => void };

export function fieldPanel(story: StoryPack): FieldPanel {
  const element = el("section", { class: "panel field-panel", attrs: { "aria-live": "polite" } });
  const show = (field: Field | null) => {
    if (!field) {
      element.replaceChildren(el("p", { class: "muted" }, t("field.hint")));
      return;
    }
    const { name, facts } = describeField(story, field);
    const colours = story.look.theme.terrain[field.terrain];
    const vars: Record<string, string> = colours ? { "--fill": colours.fill, "--line": colours.line } : {};
    element.replaceChildren(
      el("h2", {}, el("span", { class: "swatch", vars, attrs: { "aria-hidden": "true" } }), name),
      el("ul", { class: "facts" }, ...facts.map((fact) => el("li", {}, fact))),
    );
  };
  show(null);
  return { element, show };
}
