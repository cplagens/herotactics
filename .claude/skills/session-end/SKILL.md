---
name: session-end
description: Close a Herotactics work session so that a fresh one can continue cheaply – run checks, replace docs/STATUS.md, tick docs/ROADMAP.md, commit. Use when a task is finished, before committing, or for "fertig", "abschließen", "Session beenden".
---

# Session end

1. **Check:** `npm run check`. Fix failures or list them as open; never hide them.
2. **ROADMAP.md:** tick finished items, add new ones to their phase. Exit questions are answered only by the maintainer.
3. **ARCHITECTURE.md / GAME_DESIGN.md:** only if a decision or rule changed. Edit the section, add a line to §15 for decisions.
4. **scripts/INDEX.md:** row for every new script, 🗓️ → ✅.
5. **STATUS.md:** replace, same headings, ≤ 30 lines, German. "Nächste Aufgaben": at most 3, each startable without
   further context (file, §, goal). "Hinweise": only traps the next session would otherwise fall into. Finished things don't belong
   here, git knows them.
6. **Commit:** one commit per task of the package, without asking (`CLAUDE.md`). The body holds what a later reader needs to know and the diff doesn't show. Never push.
   Something to try out for the maintainer → skill `release` first.
7. **Report** (German, ≤ 8 lines): what works now, how it was checked, what is open, what the maintainer should try out.
   Suggest `/clear`.
