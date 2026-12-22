import type { en } from "./en.ts";

export const de = {
  "story.name": "Die Große Ebbe",
  "story.intro":
    "Das Meer ist verschwunden. Auf dem nackten Grund kämpfen Völker um einen neuen Kontinent, und das Wasser kommt zurück.",
  "resource.gold": "Gold",
  "resource.salvage": "Treibgut",
  "resource.water": "Süßwasser",
  "resource.pearls": "Perlen",
  "terrain.salt": "Salzebene",
  "terrain.sand": "Sand",
  "terrain.coral": "Korallenwald",
  "terrain.reef": "Riff",
  "terrain.silt": "Schlick",
  "terrain.trench": "Graben",
  "faction.league": "Hafenbund",
  "faction.deepfolk": "Tiefenvolk",
  "map.shoals": "Die Untiefen",
} satisfies Record<keyof typeof en, string>;
