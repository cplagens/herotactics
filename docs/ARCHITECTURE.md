# Herotactics – Architecture

Status: draft 0.1 (2026-12-22), nothing implemented yet. What the game is: [GAME_DESIGN.md](GAME_DESIGN.md);
order of work: [ROADMAP.md](ROADMAP.md).
Agents: don't read this file whole. `node scripts/agent/md-outline.mjs docs/ARCHITECTURE.md`, then
`node scripts/agent/md-section.mjs docs/ARCHITECTURE.md "<§>"`.

## 1. Goals and constraints

- Playable offline on macOS first, then Windows, Linux, Android and iOS, from **one** code base.
- Free and open source, no running costs, no server of ours, no account, no tracking. For a game in the LAN, a player's own
  computer is the host (§5.1).
- Built by one maintainer together with coding agents: everything is text, testable without a screen, and split so that
  a task needs only a few files.
- **One program, many stories:** factions, units, rules in detail and look come from exchangeable packs (§7).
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

3D is wanted since D40: `docs/UNITY.md` weighs a switch to Unity, Godot or an Android app. Not decided yet.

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

**Battles with models (D40):** a story can bring `look.models`. Then three.js draws the battle (`src/view3d/`) and Phaser only its maps.
Since 0.33.0 no story of the built game needs Phaser, so it is not in the build (`DRAWN` in `scripts/lib/modes.mjs`, D87).

Runtime dependencies: `phaser` (only `src/view/`) and `three` (only `src/view3d/`, loaded when a story needs it). Any other needs an entry in §15.

## 4. Structure

```text
src/
  core/       rules as pure functions: hex, rng, commands, world/, battle/, city/, modules/, visibility
  story/      types of a pack, loading and checking
  ai/         strategy/ (world), battle/, worker.ts
  session/    who plays which faction; local or LAN game behind one interface (§5.1)
  view/       Phaser: scenes, sprites, director (plays events as animation)
  view3d/     three.js: the battlefield of stories with models; shares with view what needs no Phaser
  ui/         HTML: city, diplomacy, menus, HUD; el() helper, no framework
  i18n/       de.ts, en.ts: menus only; story texts are in the pack
  platform/   saves, service worker, sound, file export
  main.ts     wires everything up
  battle.ts   the same for one battle: session, battlefield and panel, and what the player has chosen
  world.ts    the same for a game on the world map
  ladder.ts   the same for a ladder: camp, battle, and the army between them
  keeper.ts   its saves: writing them during the game, finding one to go on with
  sw.js       offline cache
host/         LAN relay, a Go program without game rules (§5.1)
stories/      one folder per story (§7): data, texts, look
public/       app icons, manifest
test/         mirrors src/; fixtures/ = small game states
scripts/      see scripts/INDEX.md
```

**Who may import whom** (checked by lint, D4: `scripts/lint/layers.grit`):

| Layer | may import |
|---|---|
| `core` | types from `story`; the data comes in as the `rules` parameter |
| `story` | nothing |
| `stories/*` | types from `story`, never another story |
| `ai` | `core` |
| `session` | `core`, `ai`, types from `story` |
| `view`, `ui` | `core` (read only), `story`, `i18n`, types from `session` |
| `view3d` | the same, and from `view` whatever does not import Phaser |
| `platform` | types from `core` |
| `host` | nothing from `src/`: Go, standard library only |

`core`, `story` and `ai` never use the DOM, `Date.now()`, `Math.random()` or timers: `tsconfig.rules.json` checks them without the
DOM library, `scripts/lint/determinism.grit` does the rest.

## 5. The core: state, command, event

Everything that happens in the game goes through one function:

```ts
type Result = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; reason: RuleError };

apply(rules: Rules, state: GameState, command: Command): Result;
legalCommands(rules: Rules, state: GameState, actor: ActorId): Command[];
```

- **Rules** is the loaded story without its look: units, terrain, modules, values.
- **State** is plain JSON: story id, turn, active faction, who controls each faction (§5.1), random state, heroes, cities, regions, diplomacy, and `battle` while one is
  running. Entities refer to each other by id. The terrain does not change and is stored separately.
- **Commands** are intentions: `{ type: "moveHero", hero: "h3", path: [...] }`. Player and AI use the same ones, so the AI
  cannot cheat.
- **Events** say what happened: `heroMoved`, `squadHit`, `terrainChanged`. The `director` turns them into animation. Skipping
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

**Randomness:** one seeded generator per area (map, world, AI), its state is part of the game state. In combat it
decides only how much a hit differs from the formula (GAME_DESIGN §6); the size of that is `luck` in the battle state.
`viewFor` hands out other random numbers than the game uses, so neither preview nor AI can know the luck; the preview
(`foresee`) names both ends instead. **Integers only** in the rules, so every device computes the same.

**Flow of a round:** `phase` is `world` or `battle`. If a rival attacks you, `apply` sets `battle`, and its turn waits
until the battle is over. This interruption is the trickiest part of the flow and gets its own tests.

**Hexes:** axial coordinates `(q, r)`, pointy top; `core/hex.ts` holds distance, neighbours, line and pathfinding. Nobody
computes hexes elsewhere.

**Visibility:** `viewFor(state, faction)` removes everything a faction cannot see, and the random state. Events are filtered the
same way. The interface and AI only get this view. What a faction remembers of places out of sight is part of the state (`world.remembered`), and a
plan is checked against that knowledge (`core/world/known.ts`), so that a refusal gives nothing away.

### 5.1 Several players

The state holds `controllers`: for each faction `human` or `ai`. It is in the save format from the first version on. Changing it is a
command too, so the AI can take over in the middle of a game when someone leaves, and hand back later.

`view` and `ui` talk only to a **session**: send a command, receive view and events. Sending is asynchronous from the start, so
the interface does not care where the rules run:

| Session | Rules run | Players |
|---|---|---|
| **Local** | in the browser | One, or several in turn on one device (hot seat). A handover screen hides the map between two people |
| **LAN** | in the browser of the hosting player; a relay connects the others | Each on their own device, in the browser |

The interface is `src/session/session.ts`. The game never waits for animations: each step arrives as one update with its events and
the view after it, and the `director` queues them. When the device passes to another person, the new view comes as an update of
its own without events; that is where the handover screen goes. It also brings what the new viewer has missed (`missed`). The AI is a function the session is given, called with a view.

**LAN host.** A web page cannot accept connections, so the host starts a small Go program (`host/`, D17). It is a **relay and knows
no rules**: it delivers the game, manages the seats and passes messages on. Rules and AI run in the browser of the hosting
player, with the same code as in a local game. It works without internet.

- **Joining:** the program shows an address and a QR code with a join code. The others open it in the browser and pick a free
  faction; nothing to install. Only computers can host; phones and tablets can join.
- **The program also delivers the game**, over `http` in the LAN. The page on GitHub Pages is not used for this: browsers restrict or block
  access from an `https` page to an unencrypted address in the LAN. Everyone thereby has the same version and story too.
- **Transport:** messages by `POST` to the relay, and by server-sent events from it. That is enough for turn-based play, and Go's
  standard library covers it, so no dependencies. Message contents are opaque to the relay.
- **The hosting browser decides:** it checks each command with `apply`. The relay stamps every message with the seat it came
  from, so nobody can play for others. Each player is sent only their own view and cannot look at hidden things; the hosting
  player could.
- **Dropped connection:** each player's browser keeps a secret seat key and gets the current view on reconnecting. The game waits, or
  the host lets the AI take over.
- **The host's tab must stay open**, otherwise the game pauses. After reopening it, the game continues from the last save.
- **Saves** are in the hosting browser, as in a local game. Browser storage belongs to address and port, so the port is fixed, and
  games move to and from the web version by export and import (§8).

## 6. AI

Ordinary program code that searches and rates moves. **No language model, no API key, no network** (D14).

Runs in a web worker so the interface never freezes. Limits are counted in **evaluated states, not milliseconds**;
otherwise a fast computer would play differently from a slow one, and replays would break.

**Battle:** luck is small, so the AI looks ahead with average hits. For each squad it rates every combination of move and action, takes
the best few and checks the strongest reply to each; the highest level plays three turns of the enemy ahead. The rating covers health, threat and position; objectives follow with
the battles that have one. The way to the enemy weighs more each round, so two careful sides do not wait for each other forever.
A hopeless battle it leaves (`giveUp.ts`). After a battle `report.ts` looks for the turns that decided it.

**World map**, in three steps per turn:

1. **Goals** are scored: expand, defend, attack, build up, pursue victory, avoid announced dangers.
2. **Assign** heroes and money to the best goals.
3. **Carry out** as normal commands; after each, check whether the situation has changed.

Character comes from weights per faction, which are part of the story. The AI knows roles and forecasts, no faction names.

**Difficulty** consists of two independent values in the game state, `world` and `battle` (D18, GAME_DESIGN §7). Each sets the search
budget and error rate of its own AI; `world` also sets the income of AI factions (`shareOf` in `core/world/economy.ts`). Mistakes are drawn from `random` in the game state, which `apply` moves on with every command, so replays stay valid. Levels are `easy`, `normal`, `hard`, `hardest`; values for battles in `src/ai/battle/skill.ts`, for the world map in
`src/ai/strategy/skill.ts`: how often it takes a goal that is only good, and how much mightier it wants to be before it attacks. From day 20 on it
dares more every day, or two equal rivals would never fight.

`planWorld` gives every command with a `reason`; `npm run world -- --log` shows them for a whole game. The AI keeps no plans: it is asked
again after every command and answers to what it sees then. Strength is compared as damage times health of both armies (`strategy/might.ts`);
measured, an army with 150 % of the guards' might wins almost always.

Battles between AI factions use the same battle AI without display.

**Patience.** The search expects the enemy to come and to attack, so waiting for the free counterattack often looks best. From round 7 on
attacking and closing in are therefore worth more from round to round, while a feared defeat and a victory hoped for by waiting count less
(`choose.ts`). Without this, a last squad stood forever next to an enemy that only defended itself.

## 7. Story packs

**Decision (D13): the program is an engine without a story. Everything that makes up a story sits in a pack** under
`stories/<id>/`. What is fixed and what a story decides: GAME_DESIGN §3.

### 7.1 Contents of a pack

```text
stories/great-ebb/
  story.ts        id, version, engine version, name, modules with values, victory conditions, optionally own difficulty names (texts `difficulty.<level>`, one list for world and battle)
  resources.ts    2–5 resources with roles
  terrain.ts      terrain types as properties
  factions/       one file per faction: traits, heroes, units, buildings, AI weights
  spells.ts  events.ts
  buildings.ts    what cities can have, with values for the effects of `BuildingDef`
  outposts.ts     kinds of places that can be taken
  finds.ts        places with choices that are gone afterwards
  skills.ts       what heroes can learn, three paths per faction
  maps/  campaign/  maps of battles, and `worlds`: map, starts and places of a game on the world map; `recipes`: the same, drawn anew from a number
  battles.ts      single battles: map, factions, who stands where; `practice: true` = lesson, with the text `battle.<id>.lesson`; `captains` as on a board
  texts/          en.ts, de.ts: all names and texts of the story
  look/           theme.ts (colours, font, map style, effects), assets.ts (key → file), images, sound
  retired.ts      replacements for removed ids
```

A pack is written as **typed TypeScript data** (D5): the compiler checks every field, and comments are possible.

```ts
export const harpooner = {
  id: "league.harpooner", tier: 1, health: 28, attack: 9, armour: 2, speed: 4, initiative: 11,
  range: 4, abilities: [{ use: "pull", distance: 1 }], cost: { gold: 60 }, upkeep: { water: 1 },
  evolvesTo: ["league.whaler"], look: "league.harpooner",
} satisfies UnitDef;
```

**Data only, no functions.** The build (Vite plugin in `scripts/lib/stories.mjs`) turns each pack into `dist/stories/<id>/<hash>/story.json` plus its files;
`dist/stories/index.json` lists all packs with name, introduction, colours and path, enough for the title screen. The app loads only the chosen story. The dev server serves the same paths, plus `mini`. So stories can be added and downloaded separately, and the program does not grow with them.

### 7.2 Generic building blocks

Behaviour is in the engine as a catalogue; stories choose from it and set values:

| Catalogue | Where | Examples |
|---|---|---|
| Abilities | `core/battle/abilities.ts` | pull, push, change terrain, barrier, shield, heal, poison, blast (any of them with reloading), later split |
| Spells of heroes | `core/battle/spells.ts` | no catalogue of their own: abilities with an id and a price in spell power |
| Faction traits | `core/world/traits.ts` | buy squads at once, better trade rates |
| Obstacles in battle | `core/battle/obstacles.ts` | shelter from shots, roll when kicked, blast, break |
| Ladders | `core/ladder.ts` | battles one after the other with an army that grows, without a world map |
| Rule modules | `core/modules/` | terrain cycle, neutral spawns, ritual, spreading territory, mobile city |
| Victory conditions | `core/world/victory.ts` | domination, ritual, alliance |
| Effects of choices | `core/world/finds.ts` | give resource, experience, heal, harm, reveal, a squad joins; later change attitude, start battle |

A **rule module** is an entry in `modules` of the pack: its name and values from the story. The order there is the one in which they act, so
the result stays reproducible. A module that needs memory keeps it in the world state; the terrain cycle needs none, because everything about it
follows from the day; what the neutral spawns put on the map are ordinary finds and guards there (`worldFields` asks it for the ground of a day, `core/world/day.ts` for the morning). There are no general hooks yet: with two or three modules
their calls are easier to read in place. Through the forecast (`phaseOn`) the AI learns "this hex will be dangerous in 3 days" without knowing whether that means a flood or
something else.

**Names in the engine are neutral:** `terrainCycle`, not `tide`; `role: "upkeep"`, not `water`.

### 7.3 Look

`view` and `ui` know only keys: `look: "league.harpooner"` leads through `assets.ts` to an image, a token or an
animated figure. `theme.ts` sets the CSS variables, which Phaser uses too, plus font, terrain drawing, effects
per ability, music and title screen. A missing image is replaced by a neutral token.

Figures (`look.figures`, types in `src/story/figure.ts`) are data too: simple solids on joints, plus clips such as `idle`, `move`,
`strike`, `fall` and `win`. `src/view/figures/` turns them into a picture for any direction. The engine decides the rest: squads look
at the nearest enemy, or at their target while they strike; more health makes a bigger figure, more damage a bigger weapon.

**Models** (`look.models`, types in `src/story/model.ts`) are the other way: battles in three dimensions. A model names parts of a kit (`look/kit.bin`: heads,
limbs, weapons, clips of movement), colours to paint them with, and own additions such as horns. `npm run models` packs the kit from the downloaded packs
(`docs/ASSETS.md`); textures become one colour per corner, so there is nothing to load but one file. With models every unit and every obstacle needs one.

Cities and outposts are figures as well (`city.<faction>`, `outpost.<id>`, `find.<id>`). The ground of the world map is baked into tiles
(`src/view/groundTiles.ts`) and only drawn again where something changes; that is why this map turns in one step.
What the ground is made of: `texture` per terrain in the theme, from the catalogue in `src/view/textures.ts`, computed like the figures instead of
loaded as images. `waves` move in a layer of their own (`src/view/waves.ts`), only where someone looks, and stand still with animation off.

This lets one story look like an ink-drawn nautical chart and another like a neon space station. Fixed: the arrangement of the controls and the
minimum requirements for legibility (§11).

### 7.4 Keeping it generic

Without checks, the first story would creep into the program. Therefore:

1. **No story name in `src/`.** A test searches for ids from all packs and fails on a hit.
2. **A second story from the start:** `test/fixtures/stories/mini` has 2 factions, 2 resources, different terrain and no module.
   Rules, AI and display are tested with it too.
3. **A real second story in Phase 5,** before the first one is expanded. It must work without story-specific changes in `src/`.
4. `check-stories` checks every pack: references, texts in all languages, value ranges, missing images, size, start balance.

**Limit:** we generalize what two stories need, not everything imaginable. Other genres (real time, no heroes,
square grid) are not a goal.

### 7.5 Ids and stories by others

- **Ids are permanent**, because saves contain them. They only have to be unique within a story.
- Stories by others are possible later, since a finished pack is only JSON and files. That needs a check at load time (structure,
  size, allowed file types). Code from others is never loaded.

## 8. Saves and offline

**Saves:** IndexedDB behind an interface in `platform/`, compressed, with `saveVersion`, story id and story version. Each story has its own save list. Migrations go step by step and are
tested with stored old saves (`test/fixtures/saves/v<n>.json`; the test also fails if the state changes its shape without a new version).
Automatic: where the game stands, after every command, the last 10 mornings, and the moments before the last 3 battles. Manual ones on top.
The five games played last keep their automatic saves. `core/save.ts` knows the format, `session/recorder.ts` the moments worth
saving, `platform/saves.ts` the storage, `keeper.ts` connects them. Every save holds the commands since the last morning, so an exported
one is a replay file: `npm run replay -- <file>`.

**Protection against loss.** WebKit limits script-writable storage for websites that go unused; apps on the home screen are
counted separately, and their counter restarts with every use [3]. Therefore:

- request `navigator.storage.persist()` at the first save,
- on iPhone and iPad, recommend adding the game to the home screen,
- **export and import saves as a file**, with a reminder on longer games. This is also how you move to another device.

**Offline:** `sw.js` stores all files of the program; each story is stored separately with its own hash, so an update loads only changed ones. The build writes the list and a hash over the content into it (approach from
free-language-learning-app). The game shows "ready for offline play" per story, only once everything of it is there. New versions load in the background and
are applied **only from the title screen**, never in the middle of a game. `npm run offline` plays through all of this.

## 9. Publishing on GitHub Pages

Same approach as free-language-learning-app, one size smaller:

- **`ci.yml`** on pull requests and `main`: `npm ci --ignore-scripts`, `npm run check`.
- **`pages.yml`** only on tags `v*` and by hand: check, build, deploy `dist/`. An ordinary push never changes the live game.
- Actions pinned to commit hashes, minimal permissions, only the deploy job may write.
- Address: `https://herotactics.github.io/`. Pages serves the root only from a repository named `herotactics.github.io` (D20). Vite uses **relative paths** (`base: "./"`), so the same build
  also runs in a native shell or on itch.io.
- **Shared origin:** all projects under `herotactics.github.io` share browser storage. All names therefore start with
  `herotactics-`. The service worker sits at the root, so its scope also covers any later project page of the organization.

**Being found:** `index.html` holds description, link preview, facts as JSON-LD and a text for readers without JavaScript; `public/` holds `robots.txt`, `sitemap.xml`,
`llms.txt` (summary for agents) and `pictures/` (`npm run pictures`). The service worker does not store them (`FOR_OTHERS` in `scripts/lib/sw.mjs`). When something
visible changes, README, `llms.txt` and the text in `index.html` change with it; `test/scripts/page.test.mjs` finds only dead addresses.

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

- **Input:** mouse, touch and keyboard are equal. Nothing works only by hovering. The figure whose turn it is
  can be carried to its goal: the preview goes along, letting go does it. Or tap: the first shows the preview, the second does it.
  Healing works the same way (`choice.ts`): onto a wounded squad, a + marks who can be healed. Other abilities need their button.
- Map and board fill the screen, `src/hud.css` lays menu, card and buttons over the edges. In sight is only what is needed each turn;
  the rest is in the menu (`menu.ts`) or the unfolded card (`hudCard.ts`). The folded card lets taps through. Buttons that repeat
  what the map can do have the class `by-key`: they show on focus, for keyboard and screen reader.
- Whose turn it is: `turnMarker.ts`, in the theme colour `highlight`, which no faction or ground of the story uses.
- Landscape first; on the phone, menus work in portrait too. Touch targets at least 44 px, board can be zoomed.
- Tilted view: `hexLayout.ts` alone knows slant, turn and height on screen; a tap hits what is seen at the front (`fieldAt`).
  Map and board turn in steps of 60° (buttons, Q and E), so the hexes always lie the same way on the screen.
  Battles in three dimensions turn freely as well: two fingers, or the right mouse button (Shift + drag). Held upright they begin at 90°, own squads in front.
- Keyboard: map and board can have the focus (`boardArea.ts`, first stop of Tab). Then the arrows choose a hex as they lie on the screen
  (`hexKeys.ts`), which only asks about it, Enter is a tap, Escape drops the choice, and a line tells so. Without the focus the arrows move the map.
- Colours only as CSS variables, passed to Phaser from the same source. Contrast to WCAG AA, checked by `npm run stories`: 4.5 for text, 3 for factions.
  Faction never by colour alone. `prefers-contrast: more` gives muted text full colour and buttons stronger edges.
- Animation speed ½×/1×/2×/off; `chosenSpeed()` in `settings.ts` starts with "off" for `prefers-reduced-motion`, otherwise with 1×. From 0.24.0 to 0.32.0 large screens began with ½×, which was too slow for the maintainer.
- Large screens: all sizes in CSS are in `rem`, which grows with the height of the window (`html` in `style.css`); the numbers over 3D figures grow with the figures (`labels.ts`).
- Shortcuts: a button names its key with `withKey()` (`src/ui/keys.ts`), one listener presses it, and CSS shows the key where there is a mouse. The list opens with "?".
- Battle also playable by keyboard; events go to an `aria-live` log. The map itself will not be fully usable with a screen reader.

## 12. Budgets

Starting values, not limits (D24): if a better game needs more, raise the value here and in the check, and say so in the
commit. They exist so that growth is noticed and has a reason.

| What | Starting value |
|---|---|
| Code incl. three.js (gzip) | 350 KB (700 KB until D57, 550 KB with Phaser until D87) |
| Start until title screen, 4G | 3 s |
| Program for offline play, without stories | 3 MB (2 MB until three.js, D40) |
| One story with images and sound | 15 MB |
| Frame rate on a mid-range phone | 30 fps, desktop 60 |
| All AI turns of a round, mid-range phone | 2 s, without display |
| `npm run check` | 30 s, or agents stop running it |
| One save, compressed | 300 KB |

To measure on a phone: "Show readings" on the title screen (`platform/meter.ts`).

## 13. Tests

| Level | What | When |
|---|---|---|
| Rules | Pure functions with small states and the story `mini` from `test/fixtures/` | every change |
| Stories | `check-stories` (§7.4) | every change |
| Invariants | Random legal commands over many seeds: no negative values, no two squads on one hex, every game ends | every change, few seeds |
| Replays | Recorded games end in the same state. Deliberate rule change = record again | every change |
| Balance | `npm run sim`: per story: win rate per faction 45–55 %, battle length 5–8 rounds | story changes |
| Interface | One pass in headless Chrome: start, battle, save, offline reload | before a release |
| Feel | The maintainer plays | end of each phase |

## 14. Security

- No requests to third parties at runtime. Content Security Policy with `default-src 'self'`; the one exception is
  `data:` and `blob:` for images, which Phaser needs. A tag in the built page (`vite.config.mjs`); `npm run offline` reports violations.
- No `innerHTML`, no `eval`. Text goes into the page through `textContent`.
- **Imported saves are untrusted:** size limit, structure check, unknown ids rejected.
- **The LAN relay treats every request as untrusted:** join code and seat key, size limit, `Host` and `Origin` checked, only
  files from the build are delivered. The hosting browser checks the structure of every message before using it. It runs only while started by hand. Traffic is unencrypted: meant for home
  networks, not for the internet.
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
| D7 | No randomness in combat. Replaced by D23 | Readable, less frustrating, AI can plan ahead (GAME_DESIGN §6) |
| D8 | Deploy only on tags `v*` | Live game changes only deliberately (§9) |
| D9 | Agent log is `docs/STATUS.md` + git, no session folders | Less to read and write per session |
| D10 | Public repository | Open source, and free GitHub Pages needs it (§9) |
| D11 | Apache-2.0 for code, CC BY 4.0 for our own images, sounds, story and game texts | Free to reuse with credit; same code license as free-language-learning-app |
| D12 | The name is "Herotactics" | Web address and save names depend on it (§9) |
| D13 | Program = engine, every story = data pack with its own factions, units, rules in detail and look | Different stories with the same program (§7) |
| D14 | AI is ordinary code, no language model | Offline, free, no API key, repeatable (§6) |
| D15 | Each faction is controlled by a human or the AI; hot seat on one device | Needs no server; the AI can fill in for anyone (§5.1) |
| D16 | LAN play through a host program that also delivers the game. In Node with the rules inside: replaced by D17 | Browsers cannot accept connections. WebRTC without a server would need codes exchanged by hand for every player (§5.1) |
| D17 | The LAN host is a relay in Go; rules and AI stay in the hosting player's browser | One small file per system, nothing to install, and the rules exist only once, in TypeScript (§5.1) |
| D18 | Difficulty is set separately for world map and battles; battles get no bonuses on values | Players differ in what they find hard; the exact preview stays true (§6, GAME_DESIGN §7) |
| D19 | Repository and game live in the GitHub organization `herotactics` | Own web address, so storage is no longer shared with the maintainer's other projects (§9) |
| D20 | The repository is named `herotactics.github.io` | Only then is the game at the root of the address, without a subfolder (§9) |
| D21 | Map and board are seen at an angle and can be turned, with height as raised columns; hexes, rules and the text board stay as they are. Squads and marks are never hidden by high ground | Height can be seen at a glance; what matters for a decision stays visible |
| D22 | Figures are solids on joints, computed and drawn on a canvas in the browser; no sprite sheets, no 3D library | Correct from every side, also while the map turns; a few KB per unit; without a graphic artist (§7.3) |
| D23 | 15 % luck on damage in combat, on trial; the preview names both ends | Battles should stay exciting after many games; small enough that a plan still decides (GAME_DESIGN §6, §10) |
| D24 | The budgets in §12 are starting values, not limits | A good game that needs more is better than a poor one that needs little |
| D25 | The order by initiative stays; a turn ends by itself or by tapping the squad, not by choosing squads freely | Decided by the maintainer on 2026-12-23: fewer buttons, same rules (GAME_DESIGN §6) |
| D26 | A world map lies in `worlds` of the pack, not in `maps`; the state names it by id and holds only what changes. Battle and world map share the costs of ground (`core/ground.ts`) | Saves stay small, a player learns the costs once |
| D27 | A battle on the world map is part of the same `GameState` and session (`world.clash` says who fights). It ends with the command `closeBattle`, sent by whoever began it | One save, one replay; everyone sees the end of the battle before the map goes on |
| D28 | A running game stands in the address (`&save=<game>.running`); a loaded save replaces nothing until the first command | A reload goes on where the player was, and looking at an old day costs nothing |
| D29 | A fallen faction leaves `world.factions`; `world.winner` ends the game. After that `activeFaction` is null and every world command is refused (`core/world/victory.ts`) | One place decides who plays on; a finished game can still be loaded and looked at |
| D30 | Figures are carried or sent with two taps, without a button to confirm; map and board fill the screen, buttons lie over them | Asked for by the maintainer on 2026-12-23: on a phone the buttons took almost half of the screen |
| D31 | Guards with `match` are reinforced to a share of the attacker's strength when the battle begins (`core/world/garrison.ts`); free cities belong to nobody and use the same rule | Asked for by the maintainer on 2026-12-23: neutral places should be an even fight at any time of the game |
| D32 | A quick battle is played by the normal battle AI inside the session, for all sides and at the same level; the forecast is five such battles with other luck | One set of rules, and the forecast cannot promise what the battle does not keep |
| D33 | Treaties are state and commands; the attitude of an AI is computed from what it knows and never stored (`core/world/attitude.ts`) | People read exactly the reasons the AI decides by, and saves stay small |
| D34 | The time limit is a setting of the device, not part of the state: `src/session/turnClock.ts` counts, the session has `finishTurn()` | The core knows no time, and replays stay independent of it |
| D35 | A building may name its city watch (`militia`); otherwise it is the first unit it offers | Balance of sieges without touching the units, whose battles are balanced on their own |
| D36 | Surrender is an offer like a treaty, tribute a dated entry (`gifts`), the ritual a count per faction in the world state | All three use what was there: offers, fading attitude, the morning of a faction |
| D37 | What others do out of sight becomes the event `rumour` in `eventsFor()`, without a place; scout reports are made in the morning from the full state | The secret is removed in one place, and no view ever contains it |
| D38 | A drawn map is stored whole in the state (`WorldState.drawn`), not only its number; `mapOf()` finds the map of both kinds | A later change of the generator or a recipe must not change running games. Costs a few kB per save |
| D39 | A barrier is an entry of its own in the battle (`BattleState.barriers`: side, last round), not a terrain | It blocks one side only and ends by itself: nobody is walled in for good, and every battle ends |
| D40 | Battles of a story with `look.models` are drawn by three.js (`src/view3d/`), everything else stays with Phaser. Changes D3 and D22 for battles | Asked for by the maintainer on 2026-12-24: much better graphics. Free models (CC0) exist in three dimensions, and rules, beats and controls did not have to change |
| D41 | The kit of models is our own small file format (`scripts/lib/kit.mjs`, `src/view3d/kit.ts`) with colours instead of textures | 1.7 MB instead of 30, no loader, no images from blobs in the CSP, and every part can be painted anew |
| D42 | A ladder keeps only the army between battles, as a setting of the device and not as a save (`src/ladder.ts`); a battle left halfway begins again | One step is short, and there is nothing else to remember |
| D43 | Ranks of experience are units of their own (`evolves`), in a ladder reached without a city | No new rule: values, abilities, balance and looks of a rank are plain data |
| D44 | Sounds are data of the story (`look.sounds`, by moment and if wanted by unit), `src/view/cues.ts` says when, `src/platform/sound.ts` plays them with Web Audio. Phaser's sound stays unused | The battle in three dimensions does not load Phaser, and one path serves both views. MP3, because every browser plays it. With animation off battles are silent: there is no time for a sound to belong to |
| D45 | Victories in ladders are counted per device over all games (setting `victories`) and open further roles (`unlocks`, `rosterOf()`); the army itself never depends on the count | Progress survives a new beginning, and an army that is running stays valid even if the count is lost |
| D46 | Battles stay with three.js; no Unity, no Godot. The look improves in packages (`docs/LOOK.md`) | Decided by the maintainer on 2026-12-25: runs well on the phone, is fun, figures are easy to tell apart. What a new engine would bring is mostly light and effects (`docs/UNITY.md`) |
| D47 | A ladder has a purse in resources of the pack; prices are the `cost` of a unit, talents are branches of `evolves` with a name (`talent`). Setting `ladder` without `purse` is from before 0.20 and still read (`readLadder()`) | Decided by the maintainer on 2026-12-25 (`docs/stories/arena.md` §6). No new rules for battles, and another currency would be data only |
| D48 | Boards of a ladder are recipes (`boards`), drawn in pairs turned by half (`core/battle/board.ts`); seed and number of the battle decide, nothing is stored. Only even numbers of rows | Asked for by the maintainer on 2026-12-25: a new board each time, but fair. Symmetry is fair without measuring; `ladder` in the browser keeps its format |
| D49 | Fire, smoke, sparks and halos are recipes of the story (`look.models.effects`), drawn as one cloud of points (`src/view3d/particles.ts`). When and where comes from `src/view/moments.ts`, which the sounds use too. Every particle follows from its age, nothing is simulated | One thing to draw however much is in the air; skipping, double speed and tests need nothing extra |
| D50 | Metal is a number at each corner of a geometry (`src/view3d/material.ts`), found by the colours that the story calls metal (`look.models.metals`). The light of a place is data by map (`look.models.moods`), handed to the board as `place` | One material and one thing to draw for each figure as before. No new parts and no textures needed |
| D51 | A ladder can go on in divisions without an end (`division`), and squads on the highest rank buy `levels`. A level is only a shield that `ladderBattle()` hands to `startBattle()`. In the setting `ladder`, `division` and `level` are optional: missing = 0 | No change of the battle rules, of `SAVE_VERSION` or of older settings; the AI needs nothing new |
| D52 | Ground that hurts is a value of the terrain (`harm`). Fire is an entry of its own in the battle (`BattleState.fires`: harm, last round), left by a blast (`burn`), not a changed terrain. Both count in one place, `harmAt()` in `core/battle/effects.ts`: when a squad comes to rest, by a shove or at the end of its turn. Save version 9 | The ground below a fire is still there afterwards, as with barriers (D39). One rule for both is one thing to learn. At the end of a turn and not at its beginning, so everybody has a turn to get out, and the AI sees the harm in its search without a weight of its own |
| D53 | A squad that carries something is a unit of its own with the id `<unit>+<item>` (`wearing()` in `core/rules.ts`). `unitDef()` works it out once and remembers it | Battle, AI, forecast and preview ask `unitDef()` anyway, so none of them needs to know about equipment, and saves keep their form. Looks and names go by `kindOf()`, the unit without the item |
| D54 | Traps are an entry of the battle by hex (`BattleState.traps`: side, harm) and an ability of the catalogue (`trap`, `core/battle/trap.ts`). Both sides see them. Whoever steps onto one stays there, so a path never leads across. Save version 10 | Hidden traps would need a view of the battle for each side, and the AI would have to guess or cheat. A way that ends on the trap needs no choice of ways around it: the player sees at once how far they get. A move can end the turn now, if the trap routs whoever moves |
| D55 | A lever is an obstacle that names two terrains (`lever`), pulled with the command for hitting an obstacle, and gone afterwards. `core/battle/lever.ts` | No new command and no new field in the save. Reusable, the AI pulled it eight times in each battle. Now it pays a price in the search (`LEVER` in `choose.ts`), because no rating shows that a chance is gone for both sides |
| D56 | A boss is a unit like any other on one hex, with two values that any unit can have: `steady` and `fury`. The ladder names one for each faction (`bosses`) and the battles where it comes (`boss`) | Figures on several hexes would touch paths, shoves, distances, reach, both views and the AI. What makes a boss is that it takes long and changes on the way, and that needs only two values |
| D57 | Of Phaser only the parts in use are built in (`scripts/lib/phaser.mjs`), and they are loaded once a screen needs them (`src/flat.ts`), like three.js for models | 685 → 468 KB of code, 93 instead of 514 KB until the title screen. Phaser has no such choice of its own; a test finds parts that are missing |
| D58 | The ground that breaks around a boss is a value of the unit (`upheaval`, `core/battle/upheaval.ts`), worked out by comparing health before and after a command. Nothing of it is stored | No new field in the save, and the AI and the forecast see it without knowing about it |
| D59 | Names of squads are positions in a list of the story (`names` of a ladder), deeds are counted from the events of a battle (`tally()`). Both are optional in the setting `ladder`; an army from before gets names when it is read | The battle knows nothing of it, so its state and the save stay as they are. The screens get the names by id (`called`) |
| D60 | A circle to hold is part of the battle (`BattleState.goal`: hexes, points, how many are needed), drawn by the board (`circle` of a `BoardDef`) and counted when a round begins (`core/battle/goal.ts`). Save version 11 | The points are nowhere else to be found. A goal on the board and not in the ladder also works in free battles, and `null` leaves every other battle as it was |
| D61 | The edge that closes in changes the terrain of the board, ring by ring (`core/battle/closing.ts`). The battle carries only when it begins and what it becomes (`BattleState.closing`), in save version 11 | Burning ground (D52) would be fifty hexes full of particles. Terrain brings its harm, its look and its explanation with it, and the AI knows it already |
| D62 | The battle of the day is a free battle whose seed is the date where the player is (`platform/today.ts`, days since 1970). Results stay in the setting `daily` | No server and no request, and still the same for everybody with the same version. New places or factions change what a date draws, which hurts nobody |
| D63 | Music is one piece for each faction (`look.music`), played by Web Audio like the sounds: in the camp one's own, in battle that of the enemy and one's own in turn (`src/music.ts`, `src/platform/music.ts`). An update takes files of a story that have not changed from the older cache (`fromBefore()` in `sw.js`) | An `<audio>` element would take over the lock screen, stop other music and ignore the volume on iPhones. Only the piece that is heard is unpacked (25 MB). With 5 MB of music every small update would otherwise load all of it again |
| D64 | The line-up before a battle is no command: `src/arrange.ts` changes the state through `core/battle/arrange.ts` before there is a session, and `playBattle()` puts it in front of the battle | Nothing has begun yet, so there is nothing to record, to undo or to hide, and neither the save nor the AI needs to know about it. A phase inside of the battle would touch the order of turns, the session and every AI |
| D65 | Taken out again on 2026-12-26 (rivals who came back with a name and a price): the maintainer does not need them. The code is in commit 6a4bcec. An army that still has `rivals` in its setting is read without them | One screen and one rule less to understand before a battle |
| D66 | Badges are goals from a catalogue (`BadgeDef`), checked once when a battle is decided, from its events (`achievedIn()`). Kept in the setting `badges` by story and ladder, with the day | Nothing is counted during a battle, so battle and save stay as they are. New badges need no code as long as the catalogue has the goal |
| D67 | Ground that gives way is a value of the terrain (`gives`: what it turns into), worked out where a squad comes to rest (`hurtByGround()` in `core/battle/effects.ts`). A chasm as the last step takes whoever stands there | The board carries it already, so no new field in the save. Several steps are several terrains, each with a look and a name, and the AI sees the fall in its search |
| D68 | A wager is the id of a goal in the setting `ladder` (`wager`), with the catalogue and the check of the badges (`fulfils()`). What is on offer is drawn from the seed of the battle and compared with its real board (`core/ladderWager.ts`) | Nothing to do that cannot be done there. The battle knows nothing of it, so save and AI stay as they are. Whatever is no longer offered after an update is paid back |
| D69 | The other way to a battle is one flag in the setting `ladder` (`way`); where it leads is worked out from the seed (`core/ladderWays.ts`), and `stepOf()` and `foeOf()` answer for the way that was chosen | Everything that asks for the next battle follows by itself: rewards, wagers, board, AI, camp. Nothing to keep in step with the setting |
| D70 | A law changes only what a battle begins with (`LadderLawDef`: shield, edge, more features on the board), handed to `battleOn()`. Which one holds is worked out from the seed and the division | No rule asks for a law, so save, AI and preview need nothing new, and a law is data. Whatever would need a new rule is ground or an obstacle first |
| D71 | An army of the own in a free battle is a list of roles and ranks (`core/ladderCustom.ts`) in the setting `free`, priced with what the units cost in the ladder | No second price list to balance, and the army stays valid for another faction. One that no longer fits after an update is replaced by the first one |
| D72 | What comes out of chests is counted in the battle (`spoils`, save version 12) and handed over by `afterBattle()`, only after a victory | The AI rates states, so it has to be in the state for the enemy to want it too. Kept after a defeat, it would pay to grab a chest and retreat, again and again |
| D73 | A gate is a kind of ground (`leads`), and the two hexes of one kind on the board belong together. `arrive()` in `gate.ts` is the one place where somebody comes to rest after a move or a shove, trap first, then gate | No list of pairs in the state, so no new save version, and the board recipes lay gates like any ground. Two pairs are two kinds, which the player can tell apart by their colour |
| D74 | An order belongs to a faction, works on everybody it fits without a target, and leaves the turn as it is (`orders.ts`, save version 12). The AI decides about it before its search, by how much of the most it brings right now (`ai/battle/order.ts`) | As one more command in the search it would double every turn to look at, and the rating cannot see that a better moment will come. No target means one button on a phone |
| D75 | Waves are part of a battle (`BattleState.waves`, `waveCame` with the whole squads in it, save version 12), not several battles in a row. Those still to come are drawn at the start, and the AI leaves them out of its search | One board, one health, one report, and the undo and the display work as always. Placing a wave in every branch of the search took up to nine seconds for a turn, now 0.4. To beat who is here is always right, so nothing is lost |
| D76 | A challenge is text in the address (`#…&challenge=…&code=…`): choice, seed, result and a check number of board and units. The first field is the version of the format | No server and nothing stored, as for the battle of the day (D62). The check number tells two versions of the game apart, for which the same seed means another battle. A result can be forged; among friends that is no reason for more |
| D77 | A current is a kind of ground (`flows`), one for each direction, and the board recipe names the one for the other half (`turned`). `carry()` in `current.ts` moves by the rules of a shove (`moveAlong()` in `shove.ts`), once each time | A direction on each hex would be a new field in map, save and recipe. Four kinds of ground cost four lines of data, and everything a shove can lead to works at once |
| D78 | A battle keeps the id of the order each side has brought (`calls`, save version 13), null = the first of the faction. The choice lies in the settings `ladder`, `free` and `onslaught`, and in the text of a challenge (its version 2) | The rules find the order through the state alone, so AI, preview and replay need nothing else. Null keeps old battles as they were |
| D79 | Boons are drawn when the onslaught begins and lie in the state (`waves.boons`, `waves.offer`, still save version 13). Taking one is a command of the squad whose turn it is; equipment becomes a unit variant as in D53 | No draw within the battle, so a replay and "undo" stay simple. The AI takes one before its search, which does not know of waves |
| D80 | A puzzle is a `BattleDef` with `puzzle`: the defenders begin as if they had had their turn, luck is 0, and `deadline` (save version 13) ends the battle after round 1. The session keeps all states of it for "undo" | No new turn order and no scripted enemy, and because nothing depends on the AI or on luck a program can try every way and prove that there is a solution |
| D81 | A goal stays a list of hexes (`goal.hexes`); those that hang together are one circle, found in `goal.ts` | Several circles without a new field in the state and without a new save version; one circle counts as before |
| D82 | What was decided in the camp is taken back by keeping the former armies in memory (`before` in `src/ladder.ts`), not in storage | The state between two battles is small and plain, and nothing is drawn by chance there. A reload keeps the army and forgets the history |
| D83 | The world map is out of the game, not out of the repository: `WORLDS` in `scripts/lib/modes.mjs` is off, so packs are shipped without worlds and recipes, and `src/worldScreens.ts` is not in the build. Rules, AI and tests stay | The maintainer wants to work on battles only and does not know whether the world map comes back. Games saved there stay in the browser, unreachable. The last version with it is v0.31.0 |
| D84 | Places, plans of the enemies and laws of a single battle are worked out from the seed of the ladder and the number of the battle, and are not kept in its state | No new field in what the browser keeps, nothing to migrate, and a reload cannot draw again. New entries in the pack can change the next battle of a tournament that has begun |
| D85 | All stones of a battle are drawn when it begins and lie in the state (`strikes.plan`, save version 14); `viewFor()` leaves only those already marked | No draw within the battle, so replay, preview and "undo" stay simple, and nobody sees what comes later, the AI included |
| D86 | Captains are ids in the state of a battle (`captains`, also save version 14), not a mark on the squad | Whoever is captain is a matter of the battle. An own squad can be appointed in the line-up, before the first command, so replays need no new command |
| D87 | The Great Ebb rests: `RESTING` in `scripts/lib/modes.mjs` names stories that stay in the repository, with their tests and on the dev server, but are not in the built game. `DRAWN` is off with it, so Phaser is not in the build either | The maintainer wants no single battles and no practice of this story; with the world map gone (D83) nothing else was left of it. Drawn in 3D it can come back. The last version with it is v0.32.0 |
| D88 | Ground that changes by itself (`rhythm` of a board, `core/battle/rhythm.ts`) follows only from the number of the round, and lies in the state of a battle (save version 15). It shares the change with levers | Nothing is drawn, so everybody can count along, and the AI and the preview see the same as the player |
| D89 | Wind (`wind` of a board or a law, `core/battle/wind.ts`) moves with `moveAlong()` like every shove, and lies in the state of a battle (save version 16). Which way comes first is drawn with the board, each is followed by its opposite | The board is the same for both sides only when it is turned, so a wind that always blows one way would help one of them. Whoever defends stays, so there is an answer without an obstacle nearby |
| D90 | Reserves (`reserves` in the state of a battle, `core/battle/reserves.ts`, also save version 16) are a list of their own, not squads without a place. Whoever counts an army after a battle uses `everybody()` | Everything that looks at `squads` may go on to believe that whoever stands is on the board. A battle can end by points or a retreat before they come, and then they have stood |
| D91 | A captive (`captive` of an obstacle, `core/battle/captive.ts`) is a unit for each faction and not one of its own. The event carries the whole squad, its id comes from its hex | Both sides want it equally, no new state and so no new save version. Whoever counts squads after a battle must take those of its end as well (`everybody(end)`), because a side can grow |
| D92 | Mist (`mist` of a board or a law, save version 17) follows from the number of the round alone: `sightIn()` in `core/battle/mist.ts`. Every range is capped there, also in the ways of the AI, which are kept for each sight | No state that changes means nothing that a command could forget. The AI plans over the end of a round and sees the mist come |
| D93 | An engine (`fires` of an obstacle, `core/battle/engine.ts`) becomes another obstacle with each bolt (`leaves`), and is aimed by where one stands | The number of bolts needs no state and so no new save version, and every obstacle id has its own look. No command with a second target, so taps, preview and AI stay as they are |
| D94 | Ground that spreads (`spreads` of a terrain, `core/battle/spreading.ts`) and undergrowth that burns down (`burns` of a terrain, in `fire.ts`) are rules of the terrain and not of a board | What grows is on the board already, so the state needs nothing new and there is no new save version. Nothing is drawn: everybody sees where it will be next, and laws can bring it anywhere its ground is |

## 16. Open questions for the maintainer

1. **Topic of the second story** (needed in Phase 5). It should differ as much as possible. Suggestion: a damaged space station, two
   crews, energy instead of fresh water. Sections lose their air on a calendar: the same module as the tide, with a completely different effect.

## 17. Sources

1. Godot docs, [Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html). The Safari and C# notes were found in the 4.3 version; check again if Godot is reconsidered.
2. MacRumors, [macOS Sequoia Gatekeeper change](https://www.macrumors.com/2024/08/06/macos-sequoia-gatekeeper-security-change/)
3. WebKit, [bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350) and [Updates to Storage Policy](https://webkit.org/?p=14403). Older sources; test on a real device in Phase 3.
4. GitHub docs, [What is GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
5. Tauri docs, [Linux Graphics Issues](https://v2.tauri.app/develop/debug/linux-graphics/)
