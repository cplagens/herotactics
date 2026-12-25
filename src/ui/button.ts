import { el } from "./el.ts";

export function button(text: string, onPress: () => void, extra = ""): HTMLButtonElement {
  // The second click of a double click would hit whatever the first one brought up
  const click = (event: Event) => {
    if (!(event instanceof MouseEvent) || event.detail <= 1) onPress();
  };
  return el("button", { class: `button ${extra}`.trim(), attrs: { type: "button" }, on: { click } }, text);
}

/** Not `disabled`: that would take the focus away from whoever just pressed the button. */
export function enable(element: HTMLElement, on: boolean): void {
  element.setAttribute("aria-disabled", String(!on));
}

/** Asks once more before it does something that cannot be taken back. */
export function sureButton(
  text: string,
  question: string,
  onPress: () => void,
  { extra = "", label }: { readonly extra?: string; readonly label?: string } = {},
): HTMLButtonElement {
  let asked = false;
  const element = button(
    text,
    () => {
      if (asked) return onPress();
      asked = true;
      element.textContent = question;
      element.removeAttribute("aria-label");
    },
    extra,
  );
  if (label) element.setAttribute("aria-label", label);
  return element;
}
