// A line over every screen with what was measured. Lets every touch through to the game below.
import { t } from "../i18n/i18n.ts";
import { el } from "./el.ts";

/** What `platform/meter.ts` tells; this layer does not know it. */
type Reading = {
  readonly rate: number;
  readonly lowest: number;
  readonly ai: { readonly last: number; readonly most: number } | null;
  readonly stored: number | null;
  readonly kept: boolean;
  readonly memory: number | null;
};

const megabytes = (bytes: number): string => (bytes / 1_000_000).toFixed(1);

export function meterText({ rate, lowest, ai, stored, kept, memory }: Reading): string {
  return [
    t("meter.rate", { rate, lowest }),
    ...(ai ? [t("meter.ai", ai)] : []),
    ...(stored === null ? [] : [t(kept ? "meter.kept" : "meter.stored", { size: megabytes(stored) })]),
    ...(memory === null ? [] : [t("meter.memory", { size: megabytes(memory) })]),
  ].join(" · ");
}

export function meterPanel(): { readonly element: HTMLElement; readonly show: (reading: Reading) => void } {
  const element = el("div", { class: "meter", attrs: { "aria-hidden": "true" } });
  return {
    element,
    show(reading) {
      element.textContent = meterText(reading);
    },
  };
}
