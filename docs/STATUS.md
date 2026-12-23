# Status – Einstieg für jede Session
Stand: 2026-12-23 · v0.2.0 ist live (https://herotactics.github.io/) · Phase 1 abgenommen · Phase 2: Kampf gegen die KI spielbar
Wird je Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erstes Paket unten (Einzelheiten: ROADMAP), das nicht auf den Maintainer wartet.

## Wo wir stehen
- **Oberfläche:** `src/ui/` (HTML mit `el()`), Texte über `t()` in `src/i18n/`. `main.ts` wechselt die Bildschirme nach der Adresse: leer = Titelbild, `#story=<id>` = Karte, dazu `&battle=<id>` = Kampf. Farben: `themeVars()` setzt die CSS-Variablen, Karte: `src/view/`, Start in `game.ts`.
- **Kampfregeln:** `apply()` und `legalCommands()` in `src/core/apply.ts`, Kampf in `src/core/battle/`: Reihenfolge, Bewegen (Höhe, Klippen, Kontrollzonen in `move.ts`), Angriff (Flanke, Höhe, Deckung in `attack.ts`), Fähigkeiten (`abilities.ts`; Gift, Schild und Nachladen in `effects.ts`), Zauber der Helden (`spells.ts`), Sieg. Testkämpfe baut `test/fixtures/battle.ts`; benannte in `battles.ts` zeigt `npm run battle -- <name>` als Text, eigene Züge mit `--do`, Fähigkeiten und Zauber als `pull@3,2`. `great-ebb` hat 16 Einheiten der Stufen 1 und 2, vier Linien je Fraktion (`stories/great-ebb/factions/`), dazu je 1 Helden mit 2 Zaubern. Werte sind erste Schätzungen; Testkämpfe `ford`, `gunners` und `heroes`.
- **Session:** `localSession()` in `src/session/local.ts`, Schnittstelle in `session.ts`: `view`, `preview`, `send`, `undo`, `subscribe`, `start`, `close`. Zurücknehmen geht, solange `canUndo` gilt: `revealsNothing()` in `core/apply.ts` zählt die harmlosen Ereignisse auf. Die KI ist eine übergebene Funktion (`ChooseCommand`): `workerAi()` in `workerAi.ts`. `viewFor()` in `src/core/visibility.ts` verbirgt noch nichts.
- **Kampf-KI:** `src/ai/battle/`: `choose.ts` (Suche, `BUDGET` in bewerteten Zuständen), `rate.ts` (Gewichte), `distances.ts` (Wege bis zum Angriff); `src/ai/worker.ts` ist der Worker. Stufen (Budget, Fehlerrate) in `skill.ts`; Fehler kommen aus `random` im `GameState`, das `apply()` mit jedem Befehl weiterschaltet. `npm run sim` misst Balance und mit `--versus` Spielstärke, `npm run battle -- ford --ai` zeigt ihre Züge.
- **Kampfbildschirm:** `src/battle.ts` verbindet Session, `src/view/BattleScene.ts` und `src/ui/battle/` (Auswahl in `choice.ts`, Vorschau in `preview.ts`, Texte in `eventText.ts`). `HexScene` ist die gemeinsame Basis mit `MapScene`: schräge Ansicht, in 60°-Schritten drehbar (`turn()`, Knöpfe in `src/ui/turnButtons.ts`), Höhen als Säulen (`ground.ts`); Neigung und Stufenhöhe (`TILT`, `LEVEL`) in `hexLayout.ts`. Aufstellungen: `battles` im Story-Paket, zum Spielstand macht sie `battleGame()` in `core/battle/fromStory.ts`. Einheiten sind Marken mit zwei Buchstaben: Bilder aus `assets` lädt die Szene noch nicht. **Vor dem Kampf:** `src/ui/battle/setupScreen.ts` wählt Stufe oder „zu zweit“ (gemerkt als Einstellung `opponent`). Eigene Namen der Stufen: Texte `difficulty.<stufe>` im Story-Paket.
- **Animation:** `src/view/director.ts` spielt die Updates der Session nacheinander ab (Tempo 1×/2×/aus, Überspringen), `beats.ts` macht aus Ereignissen Bilder je Zeitpunkt, `tokens.ts` zeichnet die Marken. Beides ohne Phaser testbar: `test/view/director.test.ts`. `shown` in `src/battle.ts` ist, was der Spieler sieht. **Hilfen:** `reachOf()` in `src/core/battle/reach.ts` (nächster Zug eines Trupps), `adviseBattle()` in `skill.ts` (Knopf „Vorschlag“).
- **Story-Pakete:** Typen und Laden in `src/story/`, Build in `scripts/lib/stories.mjs`, Prüfung `npm run stories` (Teil von `check`).
- **Auslieferung:** `src/sw.js` + `src/platform/offline.ts`, Stempel in `scripts/lib/sw.mjs`, CSP in `vite.config.mjs`, Workflows in `.github/`.

## Nächste Aufgaben
1. **Übungskämpfe** (ROADMAP Phase 2, „6 puzzle-like practice battles“; GAME_DESIGN §7): Der Maintainer findet den Kampf auf Brise zu schwer, weil unklar ist, was ein guter Zug ist. Kleine Aufstellungen mit je einem Lernziel als `battles` im Story-Paket. Zuerst die Liste der sechs Lernziele vorschlagen. Die Hilfen kommen vor der Balance.
2. **Balance** (ROADMAP Phase 2): `npm run sim` (80 Kämpfe, Seed 1): Liga 80 %, Tiefenvolk 18 %, Mitte 9 Runden. Ziel 45–55 % und 5–8 Runden. Erst klären, was an Werten und Karte liegt und was an der KI (Aale 5 %, Sängerinnen 6 %). `shellguard`: Schild 8 jede Runde hebt einen einzelnen `whaler` (Schaden 7) ganz auf. `ford` ist als Einstieg absichtlich leichter: Liga gewinnt dort KI gegen KI auf Brise 24 von 30.

## Wartet auf den Maintainer
- Helfen Reichweiten, Werte an den Marken und „Vorschlag“ und „Zurücknehmen“ beim Spielen? Sind die Zahlen auf dem Handy lesbar?
- Thema der zweiten Story (ARCHITECTURE §16), nötig in Phase 5.

## Hinweise
- Session: erst alle abonnieren, dann `start()`. `session.view()` kann der Animation voraus sein: in `src/battle.ts` immer `shown` lesen.
- Neues Ereignis im Kampf: auch in `afterEvent()` und `frameOf()` (`src/view/beats.ts`) eintragen.
- Befehle nennen Fähigkeiten nach ihrer Position in `abilities` der Einheit: Reihenfolge nach dem ersten Spielstand nicht mehr ändern.
- Service Worker nur im gebauten Spiel, nicht in `npm run dev`. Cache-Namen stehen in `sw.js` **und** `offline.ts`. Neuer Ordner unter `src/` braucht eine Zeile in `scripts/lint/layers.grit`. Biome-Grit kennt nur `(?:…)`-Gruppen und kein `r#"…"#`.
- `rng.ts`: Nach dem Ziehen `rng.state()` in den Spielzustand zurückschreiben. Algorithmus und Ziehweise sind Teil des Speicherformats.
- Neue Inhaltsart in `StoryPack`: Zeile in `contentIds()` (`scripts/lib/story-checks.mjs`), sonst gelten ihre Texte und Bilder als überzählig.
- Orte auf dem Bild immer mit Höhe: in Szenen `centreOf()`/`cornersOf()`; `beats.ts` liefert Orte auf dem Boden (`Spot`), erst die Szene dreht sie (`pointOf()`). Phaser läuft in Gerätepixeln (`pixelRatio` in `game.ts`), `HexScene` rechnet in CSS-Pixeln: Zeigerpositionen umrechnen.
