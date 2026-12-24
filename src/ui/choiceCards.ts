// A question with a few answers, each as a card with a line that explains it.
import { el } from "./el.ts";

export type Card<Value extends string> = {
  readonly value: Value;
  readonly title: string;
  readonly text: string;
  readonly pictures?: readonly Node[];
};

export function choiceCards<Value extends string>(
  name: string,
  question: string,
  cards: readonly Card<Value>[],
  chosen: Value,
  onChoose: (value: Value) => void,
): HTMLElement {
  return el(
    "fieldset",
    { class: "opponents" },
    el("legend", {}, question),
    ...cards.map(({ value, title, text, pictures = [] }) =>
      el(
        "label",
        { class: "opponent" },
        el("input", {
          attrs: { type: "radio", name, value, checked: value === chosen },
          on: { change: () => onChoose(value) },
        }),
        el(
          "span",
          {},
          el("strong", {}, title),
          el("span", { class: "muted" }, text),
          ...(pictures.length > 0 ? [el("span", { class: "card-pictures" }, ...pictures)] : []),
        ),
      ),
    ),
  );
}

/** The same with any number of answers, also none. */
export function tickCards<Value extends string>(
  name: string,
  question: string,
  cards: readonly Card<Value>[],
  chosen: readonly Value[],
  onChange: (values: readonly Value[]) => void,
): HTMLElement {
  const ticked = new Set(chosen);
  return el(
    "fieldset",
    { class: "opponents" },
    el("legend", {}, question),
    ...cards.map(({ value, title, text }) =>
      el(
        "label",
        { class: "opponent" },
        el("input", {
          attrs: { type: "checkbox", name, value, checked: ticked.has(value) },
          on: {
            change: () => {
              if (!ticked.delete(value)) ticked.add(value);
              onChange([...ticked]);
            },
          },
        }),
        el("span", {}, el("strong", {}, title), el("span", { class: "muted" }, text)),
      ),
    ),
  );
}
