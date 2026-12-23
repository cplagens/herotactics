// Turns map or battlefield, to look behind high ground. A sibling of the picture, not a child: what lies inside
// role="img" does not exist for a screen reader.
import { t } from "../i18n/i18n.ts";
import { el } from "./el.ts";

/** 1: one step clockwise, -1: one step back. */
export type Turn = 1 | -1;

export function turnButtons(onTurn: (by: Turn) => void): HTMLElement {
  const button = (by: Turn, sign: string, name: string) =>
    el(
      "button",
      {
        class: "button",
        attrs: { type: "button", "aria-label": name, title: name },
        on: { click: () => onTurn(by) },
      },
      sign,
    );
  return el(
    "div",
    { class: "turn-buttons" },
    button(-1, "↺", t("map.turnLeft")),
    button(1, "↻", t("map.turnRight")),
  );
}
