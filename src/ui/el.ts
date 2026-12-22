// Builds HTML elements. Text always goes in as text, never as markup (ARCHITECTURE §14).
export type Props = {
  readonly class?: string;
  /** Listeners by event name. */
  readonly on?: Readonly<Record<string, (event: Event) => void>>;
  /** CSS variables by name, e.g. "--accent". */
  readonly vars?: Readonly<Record<string, string>>;
  /** Everything else is an attribute: true sets it empty, false leaves it out. */
  readonly attrs?: Readonly<Record<string, string | number | boolean>>;
};

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: readonly (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props.class) element.className = props.class;
  for (const [name, value] of Object.entries(props.attrs ?? {})) {
    if (value !== false) element.setAttribute(name, value === true ? "" : String(value));
  }
  setVars(element, props.vars ?? {});
  for (const [name, listener] of Object.entries(props.on ?? {})) element.addEventListener(name, listener);
  element.append(...children);
  return element;
}

export function setVars(element: HTMLElement, vars: Readonly<Record<string, string>>): void {
  for (const [name, value] of Object.entries(vars)) element.style.setProperty(name, value);
}
