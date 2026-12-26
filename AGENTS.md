# AGENTS.md – Herotactics

Offline-capable, turn-based strategy game for the browser (PWA): tactical hex battles. A world map
with AI rivals is in the repository but switched off (`scripts/lib/modes.mjs`, D83). **The program is an engine; every story is a data pack** with its own factions, units and look. TypeScript, Phaser 4, HTML menus, GitHub Pages. Name prefix for storage and caches: `herotactics-`.

| Doc | Content |
|---|---|
| `docs/STATUS.md` | where we are, next tasks (German, ≤ 30 lines) |
| `docs/ROADMAP.md` | phases and tasks |
| `docs/ARCHITECTURE.md` | tech, layers, decisions (§15) |
| `docs/GAME_DESIGN.md` | rules for all stories |
| `docs/stories/<id>.md` | world, factions, units, look of one story |
| `docs/LOOK.md` | plan for the look of the battles in 3D |

Never read ARCHITECTURE, GAME_DESIGN or ROADMAP whole: `node scripts/agent/md-outline.mjs <file>`, then
`node scripts/agent/md-section.mjs <file> "<§ or heading>"`.

## Every session
1. Pure questions need no skill.
2. New task or "weiter" → skill `session-start`. Read nothing else up front.
3. Files changed and task done → skill `session-end`, before the commit.

Skills live in `.claude/skills/<name>/SKILL.md`; agents without skill support open the file and follow it.
Pick by folder: `src/core`, `src/ai` → `gameplay` · `stories/` → `content` · `src/view`, `src/ui`, `src/i18n` → `frontend`.

## Token discipline
- One package per session: related tasks up to the next point where the maintainer can try or decide something. One commit
  per task. Afterwards suggest `/clear`: every call re-sends the whole conversation.
- Keep packages small (one task) for battle rules, AI and save format, and never bundle topics that share no code.
- Grep first, then read line ranges. Don't re-read what is already in context.
- Independent tool calls in one turn. Keep output small (`head`, `--stat`, `-q`); summarize logs, don't paste them.
- **Text before pictures:** check rules with tests and `npm run battle` (ASCII board). Screenshot only when the look itself changed;
  one, small.
- Phaser questions: grep `node_modules/phaser/skills/<topic>/SKILL.md` first. Never open `node_modules/phaser/types/` or
  `dist/` whole.
- Never read `dist/`, `package-lock.json`, replay files or map data whole.
- Before writing a script, grep `scripts/INDEX.md`. Something you'd need again becomes a script with a row there.
- No subagents for work that takes a few greps. Larger mechanical parts go to the agent `builder` (Sonnet); when and how: skill
  `session-start`, "Delegate".
- Files under `src/` stay below about 300 lines. Split by topic, so that a task needs few of them.

## Commands
`npm run dev` · `npm run check` (types, lint, tests, build; **before reporting done**) · `npm run format` ·
`node --test test/core/hex.test.ts` (one file while working). `npm run shot` · `npm run offline` (after a build; for changes to `sw.js`, `offline.ts` or the CSP).
From Phase 2: `npm run battle` · `npm run sim`.

## Code rules
- Layers (ARCHITECTURE §4): `core` imports only types from `src/story/`; only `src/view/` imports Phaser. New rules go into `core` with a test first.
- **No story in `src/`:** no names, ids or special cases of a story or faction there, and neutral terms (`terrainCycle`, not `tide`).
  Does a story need new behaviour? Add a generic block to a catalogue (ARCHITECTURE §7.2).
- `view` and `ui` reach the game only through a session, never assume a single human player (ARCHITECTURE §5.1).
- `core`, `story`, `ai`: no DOM, no `Date.now()`, no `Math.random()`, no timers. Integers only. Random numbers through `core/rng.ts`.
- Every game action is a command through `apply()`. `view` and `ui` never change the state themselves.
- AI and interface see only `viewFor(state, faction)`. The AI does not cheat.
- TypeScript `strict`, no `any`, no `enum` or `namespace` (Node runs the files directly), imports with `.ts` ending.
- No visible text in code: `t("key")`, key in `en.ts` **and** `de.ts`. Menus: `src/i18n/`, story texts: in the pack.
- No `innerHTML`, no `eval`. No requests to third parties at runtime.
- **Content ids and save format are permanent:** a change needs a migration or an entry in the pack's `retired.ts`.
- New runtime dependency only with a decision in ARCHITECTURE §15.
- Third-party images and sound only with a line in `docs/ASSETS.md` (source, license). No material from HOMM, Disciples or other games.
- Code, comments and commits in English. Comments explain *why*.

## Git
- Claude: commits, pushes and releases as in `CLAUDE.md`. Other agents: commit only when asked, ask before every push. Exception: skill `release`.
- Conventional commits: `feat(battle): …`, `fix(core): …`, `docs: …`.
- Public docs in English, `docs/STATUS.md` in German. New architecture decision → one line in ARCHITECTURE §15.

## Talking to the maintainer
German, short. Say what was checked and how. Whether something is **fun** only the maintainer can judge: name what to try
and where. Ask before anything visible outside the repo or hard to undo.
