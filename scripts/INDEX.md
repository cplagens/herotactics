# Script index

One row per script. **Check here before writing a script or a longer command sequence**; extend an existing
script with an option rather than adding a twin. Details: `node <script> --help`.
✅ ready · 🗓️ planned (roadmap phase): build it under this name.

Rules: Node ESM `.mjs`, no shell scripts (contributors use macOS, Linux and Windows). The header comment is the
documentation (`helpFrom`). Output stays small, errors go through `fail()`. Logic goes into `lib/` with tests.
`agent/` and `lib/` have no dependencies. Nothing pushes or publishes except `release-push`.

| Script | Purpose | Call | Status |
|---|---|---|---|
| `agent/context.mjs` | Session start in one call: STATUS.md + git state | `node scripts/agent/context.mjs` | ✅ |
| `agent/md-outline.mjs` | Headings of a Markdown file with line numbers | `node scripts/agent/md-outline.mjs docs/ARCHITECTURE.md` | ✅ |
| `agent/md-section.mjs` | One section of a Markdown file | `node scripts/agent/md-section.mjs docs/ARCHITECTURE.md "6."` | ✅ |
| `build/stamp-sw.mjs` | Precache list + content hash into `dist/sw.js` (port from free-language-learning-app `lib/build.mjs`) | `npm run build` | 🗓️ 1 |
| `lib/stories.mjs` | Story packs from TypeScript to JSON + files with hash, as a Vite plugin; `readPack`, `packDirs` for other scripts (ARCHITECTURE §7.1) | runs in `npm run build` and `npm run dev` | ✅ |
| `build/check-stories.mjs` | References, texts, values, images of all packs; no story names in `src/` (§7.4); logic in `lib/story-checks.mjs` | `npm run stories`, part of `npm run check` | ✅ |
| `build/check-size.mjs` | Size budgets of `dist/` (ARCHITECTURE §12) | `npm run size` | 🗓️ 1 |
| `build/shot.mjs` | Headless screenshot as a phone, `mini` included; reports page errors. `--tap x,y`, `--run <js>`, `--lang`; `?fixture=` from phase 2 | `npm run shot -- "#story=mini" --width 844` | ✅ |
| `agent/release-push.mjs` | Push main + tag, wait for the Pages run and the live version | `node scripts/agent/release-push.mjs` | 🗓️ 1 |
| `agent/battle-text.mjs` | Battle fixture or replay as ASCII board + event list; replaces most screenshots | `npm run battle -- <fixture> [--turns 3]` | 🗓️ 2 |
| `agent/sim.mjs` | AI vs. AI in bulk: win rates, length, damage per unit | `npm run sim -- --story great-ebb --battles 200` | 🗓️ 2 |
| `agent/replay.mjs` | Run a replay file, report the first state difference or rule error | `npm run replay -- <file>` | 🗓️ 3 |
