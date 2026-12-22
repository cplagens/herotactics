// The chosen language, menu texts and the right language of story texts.
import { de } from "./de.ts";
import { en } from "./en.ts";

export type Language = "en" | "de";
export type TextKey = keyof typeof en;

const TABLES: Readonly<Record<Language, Readonly<Record<TextKey, string>>>> = { en, de };

/** Each language by its own name, so that everyone finds theirs. */
export const LANGUAGES: readonly { readonly id: Language; readonly name: string }[] = [
  { id: "en", name: "English" },
  { id: "de", name: "Deutsch" },
];

let current: Language = "en";

export const language = (): Language => current;

export function setLanguage(next: Language): void {
  current = next;
}

/** The first wish we can fulfil, e.g. from `navigator.languages`: "de-AT" counts as "de". */
export function chooseLanguage(wishes: readonly (string | null)[]): Language {
  for (const wish of wishes) {
    const base = wish?.toLowerCase().split("-")[0];
    const found = LANGUAGES.find(({ id }) => id === base);
    if (found) return found.id;
  }
  return "en";
}

/** Menu text; `{name}` is replaced by `values.name`. */
export function t(key: TextKey, values: Readonly<Record<string, string | number>> = {}): string {
  return TABLES[current][key].replace(/\{(\w+)\}/g, (gap, name: string) => String(values[name] ?? gap));
}

/** One value per language, as in stories/index.json. Every pack has English. */
export function localized<T>(values: { readonly [language: string]: T }): T | undefined {
  return values[current] ?? values.en;
}

type Tables = { readonly [language: string]: Readonly<Record<string, string>> };

/** Text of a story. A missing one shows its key: ugly, but the game goes on. */
export function storyText(texts: Tables, key: string): string {
  return texts[current]?.[key] ?? texts.en?.[key] ?? key;
}
