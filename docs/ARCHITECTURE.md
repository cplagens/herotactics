# Herotactics – Architecture

Status: draft 0.1 (2026-12-22), nothing implemented yet. What the game is: [GAME_DESIGN.md](GAME_DESIGN.md);
order of work: [ROADMAP.md](ROADMAP.md).
Agents: don't read this file whole. `node scripts/agent/md-outline.mjs docs/ARCHITECTURE.md`, then
`node scripts/agent/md-section.mjs docs/ARCHITECTURE.md "<§>"`.

## 1. Goals and constraints

- Playable offline on macOS first, then Windows, Linux, Android and iOS, from **one** code base.
- Free and open source, no running costs, no server, no account, no tracking.
- Built by one maintainer together with coding agents: everything is text, testable without a screen, and split so that
  a task needs only a few files.
- Turn-based 2D. There are no demanding frame rates or physics, but a lot of rules, AI and interface.

## 2. Browser game or installed game?

**Decision (D1): a web app that can be installed (PWA), later packaged as a native app from the same code.**

| Option | For | Against |
|---|---|---|
| **Web app (PWA)** | One build for all five systems; a link is enough to play; updates and hosting free through GitHub Pages; works offline after the first visit | Browser may delete saves (§8); no store listing; engine must be downloaded once |
| **Godot, native exports** | Mature open-source engine (MIT) with an editor; good for effects and 3D | Every system needs its own export, signing and testing; for the browser, the docs warn of Safari problems with WebGL 2, and C# projects cannot be exported to the web [1] |
| **Unity / Unreal** | Powerful, large asset stores | Not open source; far too heavy for 2D turn-based |
| **Separate native apps** | Best integration | Several code bases; not realistic here |

Why the web wins here:

1. **The game does not need what native does better.** Turn-based 2D is easily within reach of WebGL.
2. **The path to the player is shortest.** Install barriers fall away. A downloaded Mac app without Apple notarization has to be
   approved by hand in the system settings since macOS Sequoia [2]; a web app does not.
3. **It suits agent work.** Rules run in Node in milliseconds, and the interface can be checked with a headless browser.
4. **Nothing is lost.** The same `dist/` folder can go into a native shell (§10).

What we would lose, honestly: Godot's editor for animation and effects. And if the game were ever to move to Godot, the design, data
and tests would carry over, but the code would have to be rewritten.

**Reconsider if** 3D is wanted, iPhones stay below 30 fps on a large map in Phase 3, or saves get lost despite §8.

## 3. Language and engine

**Decision (D2): TypeScript.** It runs in the browser without a detour. Types catch errors before the first run, which
saves agents entire debugging rounds, and Node runs `.ts` files directly, so tests need no build step.
Rust or C# through WebAssembly would only pay off with heavy computation, and the AI here gets by without it (§6).

**Decision (D3): Phaser 4 for the map and the board, plain HTML for menus.**

| Engine | License | Size (gzip) | Assessment |
|---|---|---|---|
| **Phaser 4.3** | MIT | 408 KB | **Choice.** Hex tilemaps, camera, touch, tweens, particles and audio included. The npm package ships topic guides for coding agents (`node_modules/phaser/skills/`) |
| PixiJS 8.24 | MIT | 257 KB | Very good renderer, but camera, audio, input and scenes would be our own work |
| Excalibur 1.0 | BSD-2 | not measured | TypeScript-first, but a smaller community |
| Godot 4 | MIT | not measured | See §2 |

Sizes measured on 2026-12-22 from the minified full builds on npm.

HTML for city, diplomacy, dialogs and tooltips because text, scrolling, keyboard, screen readers and translation work there out of
the box. In an engine all of that would have to be rebuilt.

**Phaser stays replaceable:** only `src/view/` may import it. Rules, AI and saves do not know it.

| Tool | Purpose |
|---|---|
| Vite | Dev server and bundle |
| TypeScript (`strict`, `erasableSyntaxOnly`) | Type check only (`tsc --noEmit`) |
| Biome | Lint and format |
| `node --test` | Tests, no extra framework |

Runtime dependency: only `phaser`. Any other needs an entry in §15.

## 4. Structure

```text
src/
  core/       rules as pure functions: hex, rng, commands, world/, battle/, city/, tide, visibility
  content/    data: factions/, units, buildings, spells, events, maps/ (typed .ts, no logic)
  ai/         strategy/ (world), battle/, worker.ts
  view/       Phaser: scenes, sprites, director (plays events as animation)
  ui/         HTML: city, diplomacy, menus, HUD; el() helper, no framework
  i18n/       de.ts, en.ts
  platform/   saves, service worker, audio unlock, file export
  main.ts     wires everything up
  sw.js       offline cache
public/       icons, manifest, images, sound
test/         mirrors src/; fixtures/ = small game states
scripts/      see scripts/INDEX.md
```

**Who may import whom** (checked by lint, D4):

| Layer | may import |
|---|---|
| `core` | nothing except itself; content comes in as the `rules` parameter |
| `content` | types from `core` |
| `ai` | `core` |
| `view`, `ui` | `core` (read only), `i18n`, `content` for display |
| `platform` | types from `core` |

`core`, `content` and `ai` never use the DOM, `Date.now()`, `Math.random()` or timers.

## 5. The core: state, command, event

Everything that happens in the game goes through one function:

```ts
type Result = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; reason: RuleError };

apply(rules: Rules, state: GameState, command: Command): Result;
legalCommands(rules: Rules, state: GameState, actor: ActorId): Command[];
```

- **State** is plain JSON: turn, active faction, random state, heroes, cities, regions, diplomacy, and `battle` while one is
  running. Entities refer to each other by id. The terrain does not change and is stored separately.
- **Commands** are intentions: `{ type: "moveHero", hero: "h3", path: [...] }`. Player and AI use the same ones, so the AI
  cannot cheat.
- **Events** say what happened: `heroMoved`, `squadHit`, `tideRose`. The `director` turns them into animation. Skipping
  just means not playing events.
- `apply` never changes its input. An illegal command returns a reason that the interface can display.

What this gives us:

| Benefit | How |
|---|---|
| Reproducible bugs | Seed + list of commands = replay file |
| Exact preview | Run the command on a copy and show the events |
| Undo, going back | Keep earlier states |
| Balancing without playing | AI vs. AI in Node, hundreds of battles in one run |
| Cheap for agents | Board as ASCII text instead of a screenshot |

**Randomness:** one seeded generator per area (map, world, AI), its state is part of the game state. Combat uses none
(GAME_DESIGN §6). **Integers only** in the rules, so every device computes the same.

**Flow of a round:** `phase` is `world` or `battle`. If a rival attacks you, `apply` sets `battle`, and its turn waits
until the battle is over. This interruption is the trickiest part of the flow and gets its own tests.

**Hexes:** axial coordinates `(q, r)`, pointy top; `core/hex.ts` holds distance, neighbours, line and pathfinding. Nobody
computes hexes elsewhere.

**Visibility:** `viewFor(state, faction)` removes everything a faction cannot see. The interface and AI only get this
view.

## 6. AI

Runs in a web worker so the interface never freezes. Limits are counted in **evaluated states, not milliseconds**;
otherwise a fast computer would play differently from a slow one, and replays would break.

**Battle:** because nothing is random, the AI can look ahead. For each squad it rates every combination of move and action, takes
the best few and checks the strongest reply to each. The rating covers health, threat, position and objective.

**World map**, in three steps per turn:

1. **Goals** are scored: expand, defend, attack, build up, pursue victory, reach high ground before the flood.
2. **Assign** heroes and money to the best goals.
3. **Carry out** as normal commands; after each, check whether the situation has changed.

Character comes from weights per faction (the League values trade, the Deepfolk low ground). Difficulty changes the search budget
and error rate (GAME_DESIGN §7).

Every AI command carries a `reason`. It helps with debugging and feeds the scout reports for the player.

Battles between AI factions use the same battle AI without display.

## 7. Content

Units, buildings, spells and events are **typed TypeScript data** (D5), not YAML or JSON: the compiler checks every field, no
loader or schema is needed, and comments are possible.

```ts
export const harpooner = {
  id: "league.harpooner", tier: 1, health: 28, attack: 9, armour: 2, speed: 4, initiative: 11,
  range: 4, abilities: ["pull"], cost: { gold: 60 }, upkeep: { water: 1 },
  evolvesTo: ["league.whaler"],
} satisfies UnitDef;
```

- **Ids are permanent**, because saves contain them. Whoever removes one adds a replacement in `content/retired.ts`.
- Behaviour sits in a small set of **abilities** in `core/battle/abilities.ts` (pull, push, flood, shield …). Units
  combine them; new units usually need no new code.
- One test checks all references, translations and value ranges.
- Every visible text comes from `t("key")`. The key type is derived from `en.ts`, so a missing German text is a
  compile error.

If players are to bring their own content one day, a checked JSON format is added for it. Foreign code is never loaded.

## 8. Saves and offline

**Saves:** IndexedDB behind an interface in `platform/`, compressed, with `saveVersion`. Migrations go step by step and are
tested with stored old saves. Automatic: the last 10 turns plus the start of each battle. Manual slots on top.

**Protection against loss.** WebKit limits script-writable storage for websites that go unused; apps on the home screen are
counted separately, and their counter restarts with every use [3]. Therefore:

- request `navigator.storage.persist()` at the first save,
- on iPhone and iPad, recommend adding the game to the home screen,
- **export and import saves as a file**, with a reminder on longer games. This is also how you move to another device.

**Offline:** `sw.js` stores all files of a version. The build writes the list and a hash over the content into it (approach from
free-language-learning-app). The game shows "ready for offline play" only once everything is there. New versions load in the background and
are applied **only from the title screen**, never in the middle of a game.

## 9. Publishing on GitHub Pages

Same approach as free-language-learning-app, one size smaller:

- **`ci.yml`** on pull requests and `main`: `npm ci --ignore-scripts`, `npm run check`.
- **`pages.yml`** only on tags `v*` and by hand: check, build, deploy `dist/`. An ordinary push never changes the live game.
- Actions pinned to commit hashes, minimal permissions, only the deploy job may write.
- Address: `https://cplagens.github.io/herotactics/`. Vite uses **relative paths** (`base: "./"`), so the same build
  also runs in a native shell or on itch.io.
- **Shared origin:** all projects under `cplagens.github.io` share browser storage. All names therefore start with
  `herotactics-`, and the service worker is limited to `/herotactics/`.

**Prerequisite:** the repository must be public (D10). With GitHub Free, Pages works only for public repositories; private
ones need at least GitHub Pro, and the site itself is public either way [4].

## 10. Other platforms

| Stage | macOS | Windows | Linux | Android | iOS |
|---|---|---|---|---|---|
| **1. Web app** (from Phase 1) | Browser, Safari "Add to Dock", Chrome "Install" | Browser, "Install" | Browser, "Install" | "Install" | "Add to Home Screen" |
| **2. Package** (Phase 7, if needed) | Tauri | Tauri | See below | Capacitor or Tauri | Capacitor or Tauri |

- **Tauri** (MIT/Apache-2.0) uses the system's web view, so packages stay small. **On Linux this is risky:** the Tauri docs
  describe WebGL silently landing on a slow path there, depending on the driver [5]. On Linux, the web app remains the main route, with
  Electron as a fallback.
- iOS and the App Store need a paid Apple developer account. That is a decision for later; the web app does not need it.
- Platform differences go only into `src/platform/`.

## 11. Interface and accessibility

- **Input:** mouse, touch and keyboard are equal. Nothing works only by hovering; on touch, the first tap shows the preview and
  the second confirms.
- Landscape first; on the phone, menus work in portrait too. Touch targets at least 44 px, board can be zoomed.
- Colours only as CSS variables, passed to Phaser from the same source. Contrast to WCAG AA, faction never by colour alone.
- Animation speed 1×/2×/off; `prefers-reduced-motion` is respected.
- Battle also playable by keyboard; events go to an `aria-live` log. The map itself will not be fully usable with a screen reader.

## 12. Budgets

| What | Limit |
|---|---|
| Code incl. Phaser (gzip) | 700 KB |
| Start until title screen, 4G | 3 s |
| Everything for offline play | 15 MB |
| Frame rate on a mid-range phone | 30 fps, desktop 60 |
| All AI turns of a round, mid-range phone | 2 s, without display |
| `npm run check` | 30 s, or agents stop running it |
| One save, compressed | 300 KB |

## 13. Tests

| Level | What | When |
|---|---|---|
| Rules | Pure functions with small states from `test/fixtures/` | every change |
| Invariants | Random legal commands over many seeds: no negative values, no two squads on one hex, every game ends | every change, few seeds |
| Replays | Recorded games end in the same state. Deliberate rule change = record again | every change |
| Balance | `npm run sim`: win rate per faction 45–55 %, battle length 5–8 rounds | content changes |
| Interface | One pass in headless Chrome: start, battle, save, offline reload | before a release |
| Feel | The maintainer plays | end of each phase |

## 14. Security

- No requests to third parties at runtime. Content Security Policy with `default-src 'self'`; which exceptions Phaser needs
  (probably `data:` and `blob:` for images) is settled in Phase 1.
- No `innerHTML`, no `eval`. Text goes into the page through `textContent`.
- **Imported saves are untrusted:** size limit, structure check, unknown ids rejected.
- Every third-party image or sound is listed in `docs/ASSETS.md` with source and license, before it is committed.

## 15. Decisions

New decision = new line. Reversed ones stay and point to their replacement.

| No. | Decision | Reason |
|---|---|---|
| D1 | Installable web app, native packages later | One build for five systems (§2) |
| D2 | TypeScript | Browser language with type check; tests without a build (§3) |
| D3 | Phaser 4 for map and board, HTML for menus | Everything needed for 2D included, MIT (§3) |
| D4 | Rules separated from display, checked by lint | Testable, engine replaceable (§4) |
| D5 | Content as typed TypeScript data | Compiler replaces schema and loader (§7) |
| D6 | All actions as commands through `apply` | Replays, preview, fair AI (§5) |
| D7 | No randomness in combat | Readable, less frustrating, AI can plan ahead (GAME_DESIGN §6) |
| D8 | Deploy only on tags `v*` | Live game changes only deliberately (§9) |
| D9 | Agent log is `docs/STATUS.md` + git, no session folders | Less to read and write per session |
| D10 | Public repository | Open source, and free GitHub Pages needs it (§9) |
| D11 | Apache-2.0 for code, CC BY 4.0 for our own images, sounds, story and game texts | Free to reuse with credit; same code license as free-language-learning-app |
| D12 | The name is "Herotactics" | Web address and save names depend on it (§9) |

## 16. Open questions for the maintainer

None at the moment.

## 17. Sources

1. Godot docs, [Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html). The Safari and C# notes were found in the 4.3 version; check again if Godot is reconsidered.
2. MacRumors, [macOS Sequoia Gatekeeper change](https://www.macrumors.com/2024/08/06/macos-sequoia-gatekeeper-security-change/)
3. WebKit, [bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350) and [Updates to Storage Policy](https://webkit.org/?p=14403). Older sources; test on a real device in Phase 3.
4. GitHub docs, [What is GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
5. Tauri docs, [Linux Graphics Issues](https://v2.tauri.app/develop/debug/linux-graphics/)
