// The look of a story as CSS variables. style.css uses only these and has neutral values for screens without a story.
import type { ThemeBasics } from "../story/types.ts";

export function themeVars({ font, colours }: ThemeBasics): Record<string, string> {
  const vars: Record<string, string> = { "--font": font };
  for (const [name, colour] of Object.entries(colours)) vars[`--${name}`] = colour;
  return vars;
}
