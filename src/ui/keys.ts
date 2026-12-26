// Keyboard shortcuts: a button says which key it has, and one listener presses whatever is on the screen. So a shortcut
// can never do more than its button, and shows itself beside the text wherever there is a mouse (style.css).
import { type TextKey, t } from "../i18n/i18n.ts";
import { button } from "./button.ts";
import { el } from "./el.ts";

const NAME = "aria-keyshortcuts";

/** `key`: as in `keyOf`. */
export function withKey<E extends HTMLElement>(element: E, key: string): E {
  element.setAttribute(NAME, key);
  return element;
}

type Pressed = Pick<KeyboardEvent, "key" | "code" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey" | "repeat">;

/** What a button would call this key: a capital letter, a digit, "?" or "Enter". Null: belongs to the browser. */
export function keyOf({ key, code, shiftKey, ctrlKey, metaKey, altKey, repeat }: Pressed): string | null {
  if (repeat || altKey) return null;
  // The way to take something back that everybody knows
  if (ctrlKey || metaKey) return key.toLowerCase() === "z" && !shiftKey ? "Z" : null;
  if (/^[1-9]$/.test(key)) return key;
  // French keyboards have other signs in the row of digits
  const digit = /^Digit([1-9])$/.exec(code)?.[1];
  if (digit && !shiftKey) return digit;
  return key.length === 1 ? key.toUpperCase() : key === "Enter" ? key : null;
}

/** Call once for the whole page. */
export function listenForKeys(): void {
  window.addEventListener("keydown", (event) => {
    const { target, defaultPrevented } = event;
    if (defaultPrevented) return;
    if (target instanceof Element && target.closest("input, select, textarea")) return;
    const key = keyOf(event);
    // Enter presses what has the focus
    if (!key || (key === "Enter" && target !== document.body)) return;
    const top = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document;
    const wanted = [...top.querySelectorAll<HTMLElement>(`[${NAME}="${CSS.escape(key)}"]`)].find(
      (one) => !one.closest("[hidden]") && one.getAttribute("aria-disabled") !== "true",
    );
    if (!wanted) return;
    event.preventDefault();
    wanted.click();
  });
}

const KEYS: readonly (readonly [string, TextKey])[] = [
  ["← ↑ ↓ →", "keys.aim"],
  ["Enter", "keys.do"],
  ["Esc", "keys.drop"],
  ["N", "battle.next"],
  ["1 – 9", "keys.ability"],
  ["B", "keys.order"],
  ["W", "battle.wait"],
  ["D", "keys.end"],
  ["Z", "battle.undo"],
  ["H", "battle.advise"],
  ["A", "battle.automatic"],
  ["T", "keys.speed"],
  ["M", "battle.sound"],
  ["J", "music.title"],
  ["Q  E", "keys.turn"],
  ["+  −", "keys.zoom"],
  ["F", "keys.all"],
];

/** The button for the menu, and the list that it opens. */
export function keyList(): { readonly opener: HTMLElement; readonly dialog: HTMLDialogElement } {
  const dialog = el(
    "dialog",
    { class: "key-list" },
    el("h2", {}, t("keys.title")),
    el(
      "dl",
      {},
      ...KEYS.flatMap(([keys, text]) => [el("dt", {}, el("kbd", {}, keys)), el("dd", {}, t(text))]),
    ),
    withKey(
      button(t("keys.close"), () => dialog.close(), "primary"),
      "?",
    ),
  );
  const opener = withKey(
    button(t("keys.title"), () => dialog.showModal(), "with-mouse"),
    "?",
  );
  return { opener, dialog };
}
