# Status – Einstieg für jede Session
Stand: 2026-12-23 · v0.1.0 ist live (https://herotactics.github.io/) · Phase 1 wartet auf Abnahme · Phase 2 begonnen: Kampfregeln laufen in Tests, noch nicht spielbar
Wird je Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erstes Paket unten (Einzelheiten: ROADMAP), das nicht auf den Maintainer wartet.

## Wo wir stehen
- **Oberfläche:** `src/ui/` (HTML mit `el()`), Texte über `t()` in `src/i18n/`. `main.ts` wechselt die Bildschirme nach der Adresse: leer = Titelbild, `#story=<id>` = Karte. Farben: `themeVars()` setzt die CSS-Variablen, Karte: `src/view/`, Start in `game.ts`.
- **Kampfregeln:** `apply()` und `legalCommands()` in `src/core/apply.ts`, Kampf in `src/core/battle/`: Reihenfolge, Bewegen (Höhe, Klippen, Kontrollzonen in `move.ts`), Angriff (Flanke, Höhe, Deckung in `attack.ts`), Fähigkeiten (`abilities.ts`; Gift, Schild und Nachladen in `effects.ts`), Zauber der Helden (`spells.ts`), Sieg. Testkämpfe baut `test/fixtures/battle.ts`; benannte in `battles.ts` zeigt `npm run battle -- <name>` als Text, eigene Züge mit `--do`, Fähigkeiten und Zauber als `pull@3,2`. `great-ebb` hat 16 Einheiten der Stufen 1 und 2, vier Linien je Fraktion (`stories/great-ebb/factions/`), dazu je 1 Helden mit 2 Zaubern. Werte sind erste Schätzungen; Testkämpfe `ford`, `gunners` und `heroes`.
- **Session:** `localSession()` in `src/session/local.ts`, Schnittstelle in `session.ts`: `view`, `preview`, `send`, `subscribe`, `start`, `close`. Die KI ist eine übergebene Funktion (`ChooseCommand`), eine echte gibt es noch nicht. Noch von keinem Bildschirm benutzt. `viewFor()` in `src/core/visibility.ts` verbirgt noch nichts.
- **Story-Pakete:** Typen und Laden in `src/story/`, Build in `scripts/lib/stories.mjs`, Prüfung `npm run stories` (Teil von `check`).
- **Auslieferung:** `src/sw.js` + `src/platform/offline.ts`, Stempel in `scripts/lib/sw.mjs`, CSP in `vite.config.mjs`, Workflows in `.github/`.

## Nächste Aufgaben
1. **Kampfszene** (ROADMAP Phase 2, Skill `frontend`): Brett, Figuren, Reihenfolge, genaue Vorschau über `session.preview()`. Start in `main.ts` mit eigener Adresse; bis zur KI steuert man beide Seiten (beide `human`). `test/fixtures/` ist aus `src/` nicht erreichbar: Die Aufstellung braucht einen Platz im Story-Paket.
2. **`director`** (ROADMAP Phase 2): Ereignisse der Session-Updates nacheinander als Animation, Tempo, Überspringen.
3. **Kampf-KI** im Worker (ARCHITECTURE §6) als `ChooseCommand`, dazu `npm run sim`.

## Wartet auf den Maintainer
- Abnahme Phase 1 (ROADMAP, „Exit“): läuft v0.1.0 offline auf dem Mac und einem Handy?
- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.

## Hinweise

- Session: erst alle abonnieren, dann `start()`. Updates in eine Warteschlange legen, `session.view()` kann der Animation voraus sein.
- Befehle nennen Fähigkeiten nach ihrer Position in `abilities` der Einheit: Reihenfolge nach dem ersten Spielstand nicht mehr ändern.
- Service Worker nur im gebauten Spiel, nicht in `npm run dev`. Cache-Namen stehen in `sw.js` **und** `offline.ts`.
- Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
- Neue Inhaltsart in `StoryPack`: Zeile in `contentIds()` (`scripts/lib/story-checks.mjs`), sonst gelten ihre Texte und Bilder als überzählig.
- Phaser läuft in Gerätepixeln (`pixelRatio` in `game.ts`), `MapScene` rechnet in CSS-Pixeln: Zeigerpositionen umrechnen.
