# Status – Einstieg für jede Session

Stand: 2026-12-23 · Phase 1 (Grundgerüst) · Gerüst, Hexfelder, Zufall und Story-Pakete stehen, noch keine Spielregeln
Wird am Ende jeder Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erste Aufgabe unten, die nicht auf den Maintainer wartet.

## Wo wir stehen

- **Gerüst steht:** `npm run dev`, `check`, `build`. Schichtregeln (§4) als Biome-Plugins in `scripts/lint/` mit Test. Ohne Phaser.
- **`src/core/`:** `hex.ts` (Abstand, Linie, Wegfindung mit Kostenfunktion) und `rng.ts` (ein Generator je Bereich).
- **Story-Pakete:** Typen und Laden in `src/story/`, Build als Vite-Plugin (`scripts/lib/stories.mjs`). `great-ebb` und
  `test/fixtures/stories/mini` haben Ressourcen, Gelände, Fraktionen (nur Id), Karte, Texte, Farben.

## Nächste Aufgaben

Ein Paket pro Session, ein Commit pro Aufgabe.

1. **Prüfung und Karte:** `scripts/build/check-stories.mjs` in `npm run check` (§7.4): Verweise, Texte in allen Sprachen, Karten,
   Farben, Bilder; Suche nach Story-Ids in `src/`. Packs lesen mit `readPack`/`packDirs` aus `scripts/lib/stories.mjs`.
   Danach Phaser-Szene mit der Karte aus der Story (§3, §7.3), Farben aus `theme.ts`: schieben, zoomen, Feld wählen.
2. **Oberfläche:** HTML-Schicht mit `el()` und `t()` (de/en), Titelbild, Farben als Variablen; `npm run shot`.
3. **Auslieferung:** Service Worker, Manifest, Icons, `stamp-sw.mjs`, CSP (§14); `ci.yml`, `pages.yml`, `dependabot.yml`;
   `check-size.mjs`, `release-push.mjs`.

## Wartet auf den Maintainer

- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.
- Am Ende von Phase 1: Pages einschalten (Quelle: GitHub Actions).

## Hinweise

- Service Worker, Workflows und Release-Skript nicht neu erfinden: Vorlagen in `../free-language-learning-app.github.io/`
  (`scripts/lib/build.mjs`, `.github/workflows/`, `scripts/agent/release-push.mjs`).
- Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
- Kartenformat steht in `src/story/types.ts` (`MapDef`): versetzte Zeilen. Die Umrechnung nach `(q, r)` fehlt noch, gehört nach `core/hex.ts`.
