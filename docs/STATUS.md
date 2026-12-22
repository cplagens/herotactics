# Status – Einstieg für jede Session

Stand: 2026-12-23 · Phase 1 (Grundgerüst) · Gerüst, Hexfelder und Zufall stehen, noch keine Spielregeln
Wird am Ende jeder Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erste Aufgabe unten, die nicht auf den Maintainer wartet.

## Wo wir stehen

- **Programm = Engine, jede Story = Datenpaket** (D13, ARCHITECTURE §7). Erste Story: `docs/stories/great-ebb.md`.
- **Mehrere Spieler:** jede Fraktion Mensch oder KI, Hot Seat (Phase 4), LAN über einen Vermittler in Go ohne Spielregeln, erst
  in Phase 5 bauen. KI ohne Sprachmodell (D14–D17, ARCHITECTURE §5.1, GAME_DESIGN §4.8).
- **Gerüst steht:** `npm run dev`, `check`, `build`. Schichtregeln (§4) als Biome-Plugins in `scripts/lint/` mit Test. Ohne Phaser.
- **`src/core/`:** `hex.ts` (Abstand, Linie, Wegfindung mit Kostenfunktion) und `rng.ts` (ein Generator je Bereich).
- **Schwierigkeit getrennt für Welt und Kämpfe**, je vier Stufen (D18, GAME_DESIGN §7).

## Nächste Aufgaben

1. Phase 1: Story-Pakete (§7): Typen in `src/story/`, Build nach JSON, Gerüste `great-ebb` und `mini`.
2. Phase 1: `check-stories.mjs` mit Suche nach Story-Namen in `src/` (§7.4).

## Wartet auf den Maintainer

- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.
- Am Ende von Phase 1: Pages einschalten (Quelle: GitHub Actions).

## Hinweise

- Service Worker, Workflows und Release-Skript nicht neu erfinden: Vorlagen in `../free-language-learning-app.github.io/`
  (`scripts/lib/build.mjs`, `.github/workflows/`, `scripts/agent/release-push.mjs`).
- Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
