# Status – Einstieg für jede Session
Stand: 2026-12-23 · v0.1.0 ist live (https://herotactics.github.io/) · Phase 1 abgenommen · Phase 2: Kampf spielbar, zu zweit an einem Gerät, mit Animation, ohne KI
Wird je Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erstes Paket unten (Einzelheiten: ROADMAP), das nicht auf den Maintainer wartet.

## Wo wir stehen
- **Oberfläche:** `src/ui/` (HTML mit `el()`), Texte über `t()` in `src/i18n/`. `main.ts` wechselt die Bildschirme nach der Adresse: leer = Titelbild, `#story=<id>` = Karte, dazu `&battle=<id>` = Kampf. Farben: `themeVars()` setzt die CSS-Variablen, Karte: `src/view/`, Start in `game.ts`.
- **Kampfregeln:** `apply()` und `legalCommands()` in `src/core/apply.ts`, Kampf in `src/core/battle/`: Reihenfolge, Bewegen (Höhe, Klippen, Kontrollzonen in `move.ts`), Angriff (Flanke, Höhe, Deckung in `attack.ts`), Fähigkeiten (`abilities.ts`; Gift, Schild und Nachladen in `effects.ts`), Zauber der Helden (`spells.ts`), Sieg. Testkämpfe baut `test/fixtures/battle.ts`; benannte in `battles.ts` zeigt `npm run battle -- <name>` als Text, eigene Züge mit `--do`, Fähigkeiten und Zauber als `pull@3,2`. `great-ebb` hat 16 Einheiten der Stufen 1 und 2, vier Linien je Fraktion (`stories/great-ebb/factions/`), dazu je 1 Helden mit 2 Zaubern. Werte sind erste Schätzungen; Testkämpfe `ford`, `gunners` und `heroes`.
- **Session:** `localSession()` in `src/session/local.ts`, Schnittstelle in `session.ts`: `view`, `preview`, `send`, `subscribe`, `start`, `close`. Die KI ist eine übergebene Funktion (`ChooseCommand`), eine echte gibt es noch nicht. `viewFor()` in `src/core/visibility.ts` verbirgt noch nichts.
- **Kampfbildschirm:** `src/battle.ts` verbindet Session, `src/view/BattleScene.ts` und `src/ui/battle/` (Auswahl in `choice.ts`, Vorschau in `preview.ts`, Texte in `eventText.ts`). `HexScene` ist die gemeinsame Basis mit `MapScene`. Aufstellungen: `battles` im Story-Paket, zum Spielstand macht sie `battleGame()` in `core/battle/fromStory.ts`. Einheiten sind Marken mit zwei Buchstaben: Bilder aus `assets` lädt die Szene noch nicht.
- **Animation:** `src/view/director.ts` spielt die Updates der Session nacheinander ab (Tempo 1×/2×/aus, Überspringen), `beats.ts` macht aus Ereignissen Bilder je Zeitpunkt, `tokens.ts` zeichnet die Marken. Beides ohne Phaser testbar: `test/view/director.test.ts`. `shown` in `src/battle.ts` ist, was der Spieler sieht.
- **Story-Pakete:** Typen und Laden in `src/story/`, Build in `scripts/lib/stories.mjs`, Prüfung `npm run stories` (Teil von `check`).
- **Auslieferung:** `src/sw.js` + `src/platform/offline.ts`, Stempel in `scripts/lib/sw.mjs`, CSP in `vite.config.mjs`, Workflows in `.github/`.

## Nächste Aufgaben
1. **Kampf-KI** im Worker (ARCHITECTURE §6) als `ChooseCommand` in `src/battle.ts` (dort steht jetzt ein Platzhalter), dazu `npm run sim`.
2. **Schwierigkeit im Kampf** (ROADMAP Phase 2, GAME_DESIGN §7): vier Stufen über Suchbudget und Fehlerrate, Auswahl vor dem Kampf. Braucht die Kampf-KI.

## Wartet auf den Maintainer
- Kampf ausprobieren (Karte → „Kampf um die Furt“): Sind Brett, Marken und Vorschau auf dem Handy lesbar? Passt das Tempo der Animationen (Knopf „» 1×“ oben rechts)?
- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.

## Hinweise
- Session: erst alle abonnieren, dann `start()`. `session.view()` kann der Animation voraus sein: in `src/battle.ts` immer `shown` lesen.
- Neues Ereignis im Kampf: auch in `afterEvent()` und `frameOf()` (`src/view/beats.ts`) eintragen.
- Befehle nennen Fähigkeiten nach ihrer Position in `abilities` der Einheit: Reihenfolge nach dem ersten Spielstand nicht mehr ändern.
- Service Worker nur im gebauten Spiel, nicht in `npm run dev`. Cache-Namen stehen in `sw.js` **und** `offline.ts`.
- Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
- Neue Inhaltsart in `StoryPack`: Zeile in `contentIds()` (`scripts/lib/story-checks.mjs`), sonst gelten ihre Texte und Bilder als überzählig.
- Phaser läuft in Gerätepixeln (`pixelRatio` in `game.ts`), `HexScene` rechnet in CSS-Pixeln: Zeigerpositionen umrechnen.
