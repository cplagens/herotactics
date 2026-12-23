# Status – Einstieg für jede Session

Stand: 2026-12-23 · v0.1.0 ist live (https://herotactics.github.io/) · Phase 1 wartet auf Abnahme · Phase 2 begonnen: Kampfregeln laufen in Tests, noch nicht spielbar
Wird je Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erstes Paket unten (Einzelheiten: ROADMAP), das nicht auf den Maintainer wartet.

## Wo wir stehen

- **Oberfläche:** `src/ui/` (HTML mit `el()`), Texte über `t()` in `src/i18n/`. `main.ts` wechselt die Bildschirme nach der Adresse: leer = Titelbild, `#story=<id>` = Karte. Farben: `themeVars()` setzt die CSS-Variablen, Karte: `src/view/`, Start in `game.ts`.
- **Kampfregeln:** `apply()` und `legalCommands()` in `src/core/apply.ts`, Kampf in `src/core/battle/`: Reihenfolge, Bewegen (Höhe, Klippen, Kontrollzonen in `move.ts`), Angriff (Flanke, Höhe, Deckung in `attack.ts`), Fähigkeiten (`abilities.ts`; Gift und Schild in `effects.ts`), Sieg. Testkämpfe baut `test/fixtures/battle.ts`; benannte in `battles.ts` zeigt `npm run battle -- <name>` als Text, eigene Züge mit `--do`, Fähigkeiten als `pull@3,2`. `great-ebb` hat noch keine Einheiten (`units: []`), nur `mini`.
- **Story-Pakete:** Typen und Laden in `src/story/`, Build in `scripts/lib/stories.mjs`, Prüfung `npm run stories` (Teil von `check`).
- **Auslieferung:** `src/sw.js` + `src/platform/offline.ts`, Stempel in `scripts/lib/sw.mjs`, CSP in `vite.config.mjs`, Workflows in `.github/`.

## Nächste Aufgaben

1. **Einheiten für `great-ebb`**: 4 je Fraktion auf Stufe 1 und 2 (docs/stories/great-ebb.md, ROADMAP Phase 2) mit Fähigkeiten aus dem Katalog (`AbilityDef` in `src/story/types.ts`, Beispiele in `test/fixtures/stories/mini/story.ts`). Braucht ein Wasser-Gelände; Schwimmer bekommen `moveCosts`. Der Kanonier braucht Fläche und Nachladen: gibt es im Katalog noch nicht, erst klären oder weglassen.
2. **Helden mit je 2 Zaubern** (nach 1, eigene Session): Regeln in GAME_DESIGN §5 und §6 („Magic“).

## Wartet auf den Maintainer

- Abnahme Phase 1 (ROADMAP, „Exit“): läuft v0.1.0 offline auf dem Mac und einem Handy?
- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.

## Hinweise

- Befehle nennen Fähigkeiten nach ihrer Position in `abilities` der Einheit: Reihenfolge nach dem ersten Spielstand nicht mehr ändern.
- Service Worker nur im gebauten Spiel, nicht in `npm run dev`. Cache-Namen stehen in `sw.js` **und** `offline.ts`.
- Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
- Neue Inhaltsart in `StoryPack`: Zeile in `contentIds()` (`scripts/lib/story-checks.mjs`), sonst gelten ihre Texte und Bilder als überzählig.
- Phaser läuft in Gerätepixeln (`pixelRatio` in `game.ts`), `MapScene` rechnet in CSS-Pixeln: Zeigerpositionen umrechnen.
