# Status – Einstieg für jede Session

Stand: 2026-12-23 · Phase 1 (Grundgerüst) · Titelbild und Karte laufen, noch nicht ausgeliefert, noch keine Spielregeln
Wird am Ende jeder Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erstes Paket unten (Einzelheiten: ROADMAP), das nicht auf den Maintainer wartet.

## Wo wir stehen

- **Oberfläche:** `src/ui/` (HTML mit `el()`), Texte über `t()` in `src/i18n/`. `main.ts` wechselt die Bildschirme nach der Adresse:
  leer = Titelbild, `#story=<id>` = Karte. Farben: `themeVars()` setzt die CSS-Variablen, Standardwerte in `style.css`. Karte: `src/view/`, Start in `game.ts`.
- **Story-Pakete:** Typen und Laden in `src/story/`, Build in `scripts/lib/stories.mjs`, Prüfung `npm run stories` (Teil von `check`).

## Nächste Aufgaben

1. **Auslieferung:** Service Worker, Manifest, Icons, CSP (§14), Workflows, Größenprüfung, Release-Skript (ROADMAP Phase 1, Paket 3).
2. **Kampf, Anfang** (Phase 2, eigene Session): `apply`, Befehle, Ereignisse, Kampfzustand (ARCHITECTURE 5., GAME_DESIGN 6.).

## Wartet auf den Maintainer

- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.
- Am Ende von Phase 1: Pages einschalten (Quelle: GitHub Actions).

## Hinweise

- `md-section.mjs` sucht ohne Paragrafenzeichen: `"7.3"`, nicht `"§7.3"`.
- Service Worker, Workflows und Release-Skript nicht neu erfinden: Vorlagen in `../free-language-learning-app.github.io/`
  (`scripts/lib/build.mjs`, `.github/workflows/`, `scripts/agent/release-push.mjs`).
- Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
- Neue Inhaltsart in `StoryPack`: Zeile in `contentIds()` (`scripts/lib/story-checks.mjs`), sonst gelten ihre Texte und Bilder als überzählig.
- Phaser läuft in Gerätepixeln (`pixelRatio` in `game.ts`), `MapScene` rechnet in CSS-Pixeln: Zeigerpositionen umrechnen.
