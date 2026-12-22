---
name: session-start
description: Start or resume work on Herotactics with minimal reading. Use at the start of a session, for a new task, or when the user says "weiter", "mach weiter", "continue", "nächste Aufgabe".
---

# Session start

Task: $ARGUMENTS (empty or "weiter" = first item under "Nächste Aufgaben" in STATUS that does not wait for the maintainer)

1. `node scripts/agent/context.mjs`. Nothing else up front.
2. Uncommitted changes from an earlier session? Say so and ask whether they belong to the task.
3. Read only the sections the task names, with `node scripts/agent/md-section.mjs`. No § given: `grep -n -i "<keyword>" docs/*.md`.
4. Size: one package (AGENTS.md, "Token discipline"), task by task, with `npm run check` after each. Too big for one session?
   Stop after a finished task and leave the rest open in ROADMAP.
5. Tell the user in at most 4 lines (German): task, plan, what you leave out. Then start. Ask only if the answer changes the work.

Steps 1–5 run in the main conversation on purpose: one script call is cheaper than a subagent that loads the rules again.

## Delegate to `builder` (Sonnet)
The maintainer wants simple parts delegated; no need to ask. Agent tool, `subagent_type: "builder"`, when **all** of this holds:
- Nothing left to decide: the pattern exists in the repo, and ids, names and values are fixed.
- A command shows whether it is right (`npm run check`, one test file).
- It is worth the cold start: more than about 3 files or 150 lines. Smaller → do it yourself.

Always stays here: `core` and `ai` logic, types in `src/story/`, save format, ids, balance, design, docs, the **first** example of a pattern.

Brief: goal, files to change, pattern file with lines, fixed ids and values, check command, what not to touch.
Several builders at once only if they share no files. Afterwards read `git diff` yourself and run the check: the report is not proof.
Wrong twice → finish it here instead of a third brief.
