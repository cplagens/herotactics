// Menu texts. English is the model: de.ts must have the same keys. Story texts are in the packs.
export const en = {
  "title.tagline": "Turn-based strategy, one engine, many worlds",
  "title.stories": "Choose a story",
  "title.play": "Play",
  "title.language": "Language",
  "map.back": "← Stories",
  "map.view": "Map. Arrow keys move it, plus and minus zoom.",
  "field.hint": "Tap a hex to see what is there.",
  "field.height": "Height {height}",
  "field.moveCost": "Movement cost {cost}",
  "field.blocked": "Impassable",
  "loading.story": "Loading …",
  "error.title": "That did not load",
  "error.advice": "Check your connection and try again. If that does not help, reload the page.",
  "error.retry": "Try again",
} as const satisfies Record<string, string>;
