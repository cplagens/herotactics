# Status – Einstieg für jede Session

Stand: 2026-12-23 · Phase 1 (Grundgerüst) · Karte einer Story ist zu sehen, noch keine Menüs und Spielregeln
Wird am Ende jeder Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erstes Paket unten (Einzelheiten: ROADMAP), das nicht auf den Maintainer wartet.

## Wo wir stehen

- **Karte:** `src/view/` zeigt die erste Karte der Story: schieben, zoomen, Feld wählen (Maus, Touch; Pfeile und +/−). Start über
  `showMap()` in `game.ts`. Karte lesen: `src/core/map.ts`. Rechnen ohne Phaser: `hexLayout.ts`, `viewport.ts`, `gestures.ts`. Höhe = Linien im Feld.
- **Story-Pakete:** Typen und Laden in `src/story/`, Build in `scripts/lib/stories.mjs`, Prüfung `npm run stories` (Teil von `check`).

## Nächste Aufgaben

1. **Oberfläche:** HTML-Schicht mit `el()` und `t()` (de/en), Titelbild mit Story-Auswahl (ersetzt `?story=<id>` in `main.ts`), Farben als
   CSS-Variablen, Anzeige des gewählten Felds über `onPick` (§7.3, §11); `npm run shot`.
2. **Auslieferung:** Service Worker, Manifest, Icons, CSP (§14), Workflows, Größenprüfung, Release-Skript.

## Wartet auf den Maintainer

- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.
- Am Ende von Phase 1: Pages einschalten (Quelle: GitHub Actions).

## Hinweise

- Service Worker, Workflows und Release-Skript nicht neu erfinden: Vorlagen in `../free-language-learning-app.github.io/`
  (`scripts/lib/build.mjs`, `.github/workflows/`, `scripts/agent/release-push.mjs`).
- Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
- Neue Inhaltsart in `StoryPack`: Zeile in `contentIds()` (`scripts/lib/story-checks.mjs`), sonst gelten ihre Texte und Bilder als überzählig.
- Phaser läuft in Gerätepixeln (`pixelRatio` in `game.ts`), `MapScene` rechnet in CSS-Pixeln: Zeigerpositionen umrechnen.
