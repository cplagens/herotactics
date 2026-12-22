---
name: review
description: Review Herotactics changes against this project's own rules – layers, determinism, saves, fairness, offline, texts, licenses. Use for "Review", "Prüfung", before a release or a larger commit. Argument – "diff" (default, since the last tag), "full" or a path.
---

# Review

Change nothing during the review. Report in German. Work from the diff and grep hits, not whole files.

1. **Scope:** `git describe --tags --abbrev=0` → `git diff --stat <tag>..HEAD` plus `git status --short`. No tag: whole history.
   `full`: everything under `src/`, `stories/`, `scripts/`, `.github/`.
2. `npm run check`, result in one line.
3. Check only the rows whose folder changed; A always.

| | Folder | Check |
|---|---|---|
| A | all | Requests to third parties, `innerHTML`, `eval`, secrets, new dependency without a decision in §15 |
| B | src | Names, ids or special cases of a story; terms that fit only one story (ARCHITECTURE §7.4) |
| B2 | core, ai | `Math.random`, `Date.now`, floating-point numbers, input changed by `apply`, rule without a test, order depending on object keys |
| C | core, platform | State shape changed without `saveVersion` + migration; content id removed or renamed; import checks for foreign saves |
| D | ai | Access past `viewFor`, budget in time, special cases by faction id |
| E | stories | Functions in the pack, imports from another story; unused or unreachable content, values far outside their tier, text without an effect stated |
| F | view, ui | Rules computed in the display, animation that cannot be skipped, hover-only, missing keyboard access, fixed text, colour as the only signal |
| G | sw.js, build | New files in the precache list, update only from the title screen, size budgets (§12) |
| H | .github | Actions pinned to hashes, minimal permissions, no `pull_request_target` with checkout |
| I | public | Every third-party file in `docs/ASSETS.md`, license compatible |

4. **Report:** findings by severity (Kritisch / Hoch / Mittel / Niedrig), each with `file:line`, a concrete case where it goes wrong, and a
   fix. Only what you have verified in the code. Areas without findings in one line. Then ask what to fix.
5. Findings that stay open → "Nächste Aufgaben" in STATUS or ROADMAP.
