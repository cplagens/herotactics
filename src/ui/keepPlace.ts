/** `redraw` builds everything in `root` anew: whoever reads further down stays there, and so does the focus. */
export function keepPlace(root: HTMLElement, redraw: () => void): void {
  const { scrollTop } = document.documentElement;
  const focused = nameOf(document.activeElement);
  redraw();
  const same = [...root.querySelectorAll<HTMLElement>("button, input")].find(
    (element) => focused !== null && nameOf(element) === focused,
  );
  same?.focus({ preventScroll: true });
  document.documentElement.scrollTop = scrollTop;
}

const nameOf = (element: Element | null): string | null =>
  element instanceof HTMLInputElement
    ? `${element.name}=${element.value}`
    : (element?.getAttribute("aria-label") ?? null);
