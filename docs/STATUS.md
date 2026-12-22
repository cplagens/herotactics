# Status – Einstieg für jede Session

Stand: 2026-12-22 · Phase 0 (Grundlagen) · noch kein Spielcode
Wird am Ende jeder Session **ersetzt** (≤ 30 Zeilen). „weiter“ = erste Aufgabe unten, die nicht auf den Maintainer wartet.

## Wo wir stehen

- Spielkonzept, Architektur, Roadmap, Agent-Regeln und Skills stehen (Entwurf 0.1).
- Entschieden: Repo öffentlich, Apache-2.0 + CC BY 4.0, Name „Herotactics“ (D10–D12). `LICENSE` und `README.md` liegen vor.
- Skripte: `context`, `md-outline`, `md-section`. Alle weiteren in `scripts/INDEX.md` sind geplant.

## Nächste Aufgaben

1. Phase 1: Projektgerüst (`package.json`, TypeScript, Vite, Biome mit Importregeln, `.gitignore`).
2. Phase 1: `core/hex.ts` und `core/rng.ts` mit Tests.
3. Phase 1: Phaser-Szene mit Hex-Karte (verschieben, zoomen, Feld wählen).

## Wartet auf den Maintainer

- Nichts. Am Ende von Phase 1: Pages einschalten (Quelle: GitHub Actions).

## Hinweise

- Service Worker, Workflows und Release-Skript nicht neu erfinden: Vorlagen in `../free-language-learning-app.github.io/`
  (`scripts/lib/build.mjs`, `.github/workflows/`, `scripts/agent/release-push.mjs`).
