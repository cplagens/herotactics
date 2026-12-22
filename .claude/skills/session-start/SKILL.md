---
name: session-start
description: Start or resume work on Herotactics with minimal reading. Use at the start of a session, for a new task, or when the user says "weiter", "mach weiter", "continue", "nächste Aufgabe".
---

# Session start

Task: $ARGUMENTS (empty or "weiter" = first item under "Nächste Aufgaben" in STATUS that does not wait for the maintainer)

1. `node scripts/agent/context.mjs`. Nothing else up front.
2. Uncommitted changes from an earlier session? Say so and ask whether they belong to the task.
3. Read only the sections the task names, with `node scripts/agent/md-section.mjs`. No § given: `grep -n -i "<keyword>" docs/*.md`.
4. Too big for one session (more than about 5 files or several features)? Take the first useful part and add the rest to ROADMAP.
5. Tell the user in at most 4 lines (German): task, plan, what you leave out. Then start. Ask only if the answer changes the work.

Runs in the main conversation on purpose: one script call is cheaper than a subagent that loads the rules again.
