# Status – Einstieg für jede Session

Stand: 2026-12-22 · Phase 0 (Grundlagen) · noch kein Spielcode
Wird am Ende jeder Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erste Aufgabe unten, die nicht auf den Maintainer wartet.

## Wo wir stehen

- Spielkonzept, Architektur, Roadmap, Agent-Regeln und Skills stehen (Entwurf 0.1).
- Skripte: `context`, `md-outline`, `md-section`. Alle weiteren in `scripts/INDEX.md` sind geplant.

## Nächste Aufgaben

1. Phase 1: Projektgerüst (`package.json`, TypeScript, Vite, Biome mit Importregeln, `.gitignore`).
2. Phase 1: `core/hex.ts` und `core/rng.ts` mit Tests.
3. Phase 1: Phaser-Szene mit Hex-Karte (verschieben, zoomen, Feld wählen).

## Wartet auf den Maintainer

- Repo öffentlich machen oder GitHub Pro? Nötig für den ersten Deploy (ARCHITECTURE §16).
- Lizenz: Vorschlag Apache-2.0 für Code, CC BY 4.0 für eigene Bilder und Texte.
- Name „Herotactics“ endgültig? Vor Aufgabe 1 klären, wenn möglich.

## Hinweise

- Service Worker, Workflows und Release-Skript nicht neu erfinden: Vorlagen in `../free-language-learning-app.github.io/`
  (`scripts/lib/build.mjs`, `.github/workflows/`, `scripts/agent/release-push.mjs`).
