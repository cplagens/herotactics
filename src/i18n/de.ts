import type { en } from "./en.ts";

export const de = {
  "title.tagline": "Rundenstrategie: eine Engine, viele Welten",
  "title.stories": "Wähle eine Story",
  "title.play": "Spielen",
  "title.language": "Sprache",
  "title.offline": "Offline spielbar",
  "title.update": "Eine neue Version ist bereit.",
  "title.updateNow": "Jetzt aktualisieren",
  "map.back": "← Storys",
  "map.view": "Karte. Pfeiltasten verschieben sie, Plus und Minus zoomen.",
  "field.hint": "Tippe auf ein Feld, um zu sehen, was dort ist.",
  "field.height": "Höhe {height}",
  "field.moveCost": "Bewegungskosten {cost}",
  "field.blocked": "Unpassierbar",
  "loading.story": "Lädt …",
  "error.title": "Das hat nicht geladen",
  "error.advice": "Prüfe deine Verbindung und versuche es noch einmal. Hilft das nicht, lade die Seite neu.",
  "error.retry": "Noch einmal",
} as const satisfies Record<keyof typeof en, string>;
