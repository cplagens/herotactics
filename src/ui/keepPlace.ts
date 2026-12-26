/** Whatever scrolls: the page itself never does (style.css). With several pages in one screen, `data-scroll` names the one. */
const scrollerIn = (root: HTMLElement): HTMLElement | null =>
  root.querySelector<HTMLElement>("[data-scroll], .setup-screen");

/** `redraw` builds everything in `root` anew: whoever reads further down stays there, and so does the focus. */
export function keepPlace(root: HTMLElement, redraw: () => void): void {
  const before = scrollerIn(root);
  const [page, scrollTop] = [before?.dataset.scroll, before?.scrollTop ?? 0];
  const focused = nameOf(document.activeElement);
  redraw();
  const same = [...root.querySelectorAll<HTMLElement>("button, input, select")].find(
    (element) => focused !== null && nameOf(element) === focused,
  );
  same?.focus({ preventScroll: true });
  const after = scrollerIn(root);
  // Another page begins at its top
  if (after && after.dataset.scroll === page) after.scrollTop = scrollTop;
}

const nameOf = (element: Element | null): string | null =>
  element instanceof HTMLInputElement
    ? `${element.name}=${element.value}`
    : (element?.getAttribute("aria-label") ?? null);
