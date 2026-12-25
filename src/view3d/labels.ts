// Numbers over the battlefield: health of the squads, forecasts, and what a blow has done. As HTML, so that they stay
// sharp and readable at any distance.
import type { Point } from "../view/hexLayout.ts";

export type TagText = {
  readonly side: string;
  readonly colour: string;
  readonly health: number;
  /** From 0 to 1. */
  readonly full: number;
  /** Least and most that is left after what is being chosen, from 0 to 1. */
  readonly after: readonly [number, number] | null;
  /** What is on the squad, as short signs. */
  readonly signs: string;
  readonly forecast: string | null;
  readonly active: boolean;
};

type Tag = { readonly root: HTMLElement; readonly draw: (text: TagText) => void };

function make(className: string, parent?: HTMLElement): HTMLElement {
  const element = document.createElement("span");
  element.className = className;
  parent?.append(element);
  return element;
}

/** So high is a figure on a phone, where the numbers have their smallest size. */
const PHONE_FIGURE = 27;
/** Slower than the figures: from nearby the numbers should not cover them. */
const GROWTH = 0.9;
export const labelSize = (figure: number): number =>
  Math.min(5, Math.max(1, (figure / PHONE_FIGURE) ** GROWTH));

export class Labels {
  readonly element = make("board-labels");
  private readonly tags = new Map<string, Tag>();
  private readonly floating: HTMLElement[] = [];
  private size = "";

  constructor() {
    // The panel beside it says the same in whole sentences
    this.element.setAttribute("aria-hidden", "true");
  }

  /** How high the bar with the health is, in CSS pixels. */
  get high(): number {
    return 14 * Number(this.size || 1);
  }

  /** `figure`: how high a figure is on the screen, in CSS pixels. Numbers grow with it, or on a large screen they are lost. */
  fitTo(figure: number): void {
    const size = labelSize(figure).toFixed(2);
    if (size === this.size) return;
    this.size = size;
    this.element.style.setProperty("--size", size);
  }

  /** Null: not to be seen. */
  tag(id: string, at: Point | null, text: () => TagText): void {
    let tag = this.tags.get(id);
    if (!at) {
      if (tag) tag.root.hidden = true;
      return;
    }
    if (!tag) {
      tag = this.create();
      this.tags.set(id, tag);
    }
    tag.root.hidden = false;
    move(tag.root, at);
    tag.draw(text());
  }

  /** Rising numbers. */
  float(texts: readonly { readonly at: Point; readonly text: string }[]): void {
    texts.forEach(({ at, text }, index) => {
      const label = this.floating[index] ?? make("board-float", this.element);
      this.floating[index] = label;
      label.hidden = false;
      if (label.textContent !== text) label.textContent = text;
      label.classList.toggle("good", text.startsWith("+"));
      move(label, at);
    });
    for (const label of this.floating.slice(texts.length)) label.hidden = true;
  }

  private create(): Tag {
    const root = make("board-tag", this.element);
    const forecast = make("board-forecast", root);
    const signs = make("board-signs", root);
    const bar = make("board-bar", root);
    const [left, unsure] = [make("board-left", bar), make("board-unsure", bar)];
    const number = make("board-number", bar);
    let before = "";
    return {
      root,
      draw(text) {
        const now = JSON.stringify(text);
        if (now === before) return;
        before = now;
        root.classList.toggle("active", text.active);
        root.dataset.side = text.side;
        root.style.setProperty("--faction", text.colour);
        const [least, most] = text.after ?? [text.full, text.full];
        left.style.width = `${100 * Math.min(least, text.full)}%`;
        unsure.style.left = left.style.width;
        unsure.style.width = `${100 * Math.max(0, Math.max(most, text.full) - least)}%`;
        number.textContent = String(text.health);
        signs.textContent = text.signs;
        forecast.textContent = text.forecast ?? "";
      },
    };
  }
}

function move(element: HTMLElement, { x, y }: Point): void {
  element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
}
