// Full screen messages: loading, and what to do when that fails.
import { t } from "../i18n/i18n.ts";
import { el } from "./el.ts";

export const loadingScreen = (): HTMLElement =>
  el("div", { class: "message-screen", attrs: { role: "status" } }, el("p", {}, t("loading.story")));

export const errorScreen = (onRetry: () => void): HTMLElement =>
  el(
    "div",
    { class: "message-screen", attrs: { role: "alert" } },
    el("h1", {}, t("error.title")),
    el("p", {}, t("error.advice")),
    el(
      "button",
      { class: "button primary", attrs: { type: "button" }, on: { click: onRetry } },
      t("error.retry"),
    ),
  );
