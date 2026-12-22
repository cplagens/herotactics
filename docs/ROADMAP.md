# Roadmap

`[x]` done · `[ ]` open. Each item is meant to fit into one agent session; split it if it doesn't. § without a file name =
[ARCHITECTURE.md](ARCHITECTURE.md), GD = [GAME_DESIGN.md](GAME_DESIGN.md). Agents tick items in skill `session-end`.

**Order:** biggest risk first. Whether the battle is fun decides about the whole game, so it comes before the world map.
Every phase ends with something playable, a green `npm run check` and an exit question. If the answer is no, the phase
goes on instead of the next one starting.

## Phase 0 – Foundation

- [x] Game design, architecture, roadmap
- [x] `AGENTS.md`, `CLAUDE.md`, skills, helper scripts
- [ ] Maintainer: answer the open questions (§16: public repo, license, name)
- [ ] `LICENSE`, short `README.md` (what, status, how to start)

## Phase 1 – Skeleton, live on the web → v0.1

*You open the web address on the Mac, move around an empty hex map and can do so offline too.*

- [ ] `package.json`, `tsconfig.json`, Vite, Biome with import rules (§4), `.gitignore`; `npm run dev`, `check`, `build`
- [ ] `core/hex.ts` and `core/rng.ts` with tests
- [ ] Phaser scene with a hex map from data: pan, zoom, pick a hex with mouse and touch
- [ ] HTML layer over it: `el()`, `t()` with `de` + `en`, title screen, colours as variables
- [ ] `npm run shot`: headless screenshot
- [ ] Service worker, manifest, icons; `stamp-sw.mjs`; settle the Content Security Policy (§14)
- [ ] `ci.yml`, `pages.yml`, `dependabot.yml`; `check-size.mjs`, `release-push.mjs`
- [ ] Maintainer: switch on Pages (source: GitHub Actions); release v0.1.0

**Exit:** does it run offline on the Mac and on one phone?

## Phase 2 – The battle → v0.2

*One battle, Harbour League against Deepfolk, against a serious AI. No world map.*

- [ ] `apply`, commands, events, battle state; initiative, move, attack, counterattack (§5, GD §6)
- [ ] `npm run battle`: battle as ASCII text
- [ ] Terrain: height, water, cover, flanking, zones of control
- [ ] Abilities: pull, push, flood, shield, heal, poison
- [ ] 4 units per faction at tiers 1 and 2; one hero each with 2 spells
- [ ] Battle scene: board, tokens, order bar, exact preview
- [ ] `director`: events as animation, speed, skip
- [ ] Battle AI in a worker (§6); `npm run sim`
- [ ] Undo a move, wait, defend, retreat; battle report
- [ ] 6 puzzle-like practice battles that double as a tutorial
- [ ] Balance: win rates 45–55 % between the factions

**Exit:** does the maintainer still want to play another one after 10 battles? Answer GD §10, questions 1 and 2.

## Phase 3 – The world map → v0.3

*Explore, build, recruit and fight against neutral guards and the Drowned. No rivals yet.*

- [ ] World state, rounds, hero movement with pathfinding, fog of war and `viewFor`
- [ ] A hand-made map of 40 × 30 with regions and outposts
- [ ] Four resources, income, upkeep in fresh water
- [ ] City: slots, buildings, recruiting; city screen in HTML
- [ ] Heroes: experience, skill choice; squads: experience, evolution
- [ ] World map → battle → back, with losses, routed squads and returning heroes
- [ ] Tide calendar, flooding, wrecks afterwards
- [ ] Wrecks, ruins with choices, neutral guards, the Drowned
- [ ] Saves: IndexedDB, 10 turns back, export and import, first migration test; `npm run replay`
- [ ] Check frame rate and storage on a real iPhone and Android phone (§2 "Reconsider if")

**Exit:** does the flood lead to interesting plans (GD §10, question 3)? Do saves survive a week on the iPhone?

## Phase 4 – Rivals → v0.4, first complete game

*A whole game against one to three AI factions that explore, build and attack.*

- [ ] Faction turns one after another, including an attack in the middle of a rival's turn
- [ ] World AI: expand, build up, defend
- [ ] World AI: attack, retreat, plan for the tide
- [ ] Show rivals' turns, scout reports, rumours
- [ ] War, truce and peace with visible reasons
- [ ] Quick battle with forecast
- [ ] Victory by domination, defeat, offer of surrender, end screen
- [ ] AI vs. AI over whole games: every game ends, none crashes

**Exit:** does the maintainer finish a game voluntarily? Are defeats understandable? GD §10, question 4.

## Phase 5 – Breadth and balance → v0.5 to v0.8

- [ ] Salt Order: units, buildings, salt lines, AI weights
- [ ] Reefgrowth: units, buildings, growth, split and merge, AI weights
- [ ] Tier 3 with forks for all factions
- [ ] Alliances, tribute, trade
- [ ] Tidal Heart victory
- [ ] Map generator from a seed, with a fairness check of start positions
- [ ] Four difficulty levels
- [ ] Final artwork in nautical-chart style, `docs/ASSETS.md`
- [ ] Sound and music
- [ ] Full keyboard control, contrast, reduced motion (§11)

**Exit:** have at least 3 people who are not the maintainer finished a game?

## Phase 6 – Story → v0.9

- [ ] Script for events, dialogue and mission goals as data
- [ ] World map tutorial as the first mission
- [ ] Campaign Act 1 (Harbour League, 4–5 missions, GD §2)
- [ ] Event texts in German and English

**Exit:** does someone who has never played such a game understand the first mission without help?

## Phase 7 – Version 1.0

- [ ] Phone polish: touch, small screens, battery
- [ ] Tests in Firefox and Safari
- [ ] Decide on native packages (§10); macOS first if so
- [ ] README with pictures, contribution guide, issue templates
- [ ] Two weeks without new features, bugs only; release v1.0.0

## Later (unordered)

Wreckwalkers · Deepfolk, Salt Order and Reefgrowth campaigns · alliance victory and the Undertow as final battle · hot seat ·
scenario editor · daily puzzle battle · chronicle export · more languages · app stores
