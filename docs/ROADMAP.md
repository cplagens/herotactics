# Roadmap

`[x]` done · `[ ]` open. One agent session takes one package: a group of items under a
**Package** line, otherwise a single item. § without a file name =
[ARCHITECTURE.md](ARCHITECTURE.md), GD = [GAME_DESIGN.md](GAME_DESIGN.md),
Ebb = [stories/great-ebb.md](stories/great-ebb.md). Agents tick items in skill `session-end`.

**Order:** biggest risk first. Whether the battle is fun decides about the whole game, so it comes before the world map.
Every phase ends with something playable, a green `npm run check` and an exit question. If the answer is no, the phase
goes on instead of the next one starting.

## Phase 0 – Foundation

- [x] Game design, architecture, roadmap
- [x] `AGENTS.md`, `CLAUDE.md`, skills, helper scripts
- [x] Decisions on public repo, license and name (D10–D12)
- [x] `LICENSE`, short `README.md`
- [x] Maintainer: set the repository to public

## Phase 1 – Skeleton, live on the web → v0.1

*You open the web address on the Mac, move around an empty hex map and can do so offline too.*

- [x] `package.json`, `tsconfig.json`, Vite, Biome with import rules (§4), `.gitignore`; `npm run dev`, `check`, `build`
- [x] `core/hex.ts` and `core/rng.ts` with tests
- [x] Story packs (§7): types in `src/story/`, build to JSON, loading; skeletons `stories/great-ebb` and `test/fixtures/stories/mini`

**Package 1 – check and map**

- [x] `check-stories.mjs`, including the search for story names in `src/`
- [x] Phaser scene with a hex map from the story, colours and terrain from its `theme.ts`: pan, zoom, pick a hex with mouse and touch

**Package 2 – interface**

- [x] HTML layer over it: `el()`, `t()` with `de` + `en`, title screen, colours as variables
- [x] `npm run shot`: headless screenshot

**Package 3 – delivery**

- [x] Service worker, manifest, icons; `stamp-sw.mjs`; settle the Content Security Policy (§14)
- [x] `ci.yml`, `pages.yml`, `dependabot.yml`; `check-size.mjs`, `release-push.mjs`

**Afterwards**

- [x] Maintainer: switch the source of Pages from the branch to GitHub Actions; release v0.1.0

**Exit:** does it run offline on the Mac and on one phone? Does the same build show `mini` with a different look?

**Accepted** by the maintainer on 2026-12-23: v0.1.0 runs offline on the Mac and on a phone.

## Phase 2 – The battle → v0.2

*One battle, Harbour League against Deepfolk, against a serious AI. No world map.*

- [x] `apply`, commands, events, battle state; initiative, move, attack, counterattack (§5, GD §6)
- [x] `npm run battle`: battle as ASCII text
- [x] Terrain: height, water, cover, flanking, zones of control
- [x] Catalogue of abilities: pull, push, change terrain, shield, heal, poison (§7.2)
- [x] Ebb: units at tiers 1 and 2, four lines for the Deepfolk, three for the League; all battle tests also run with `mini`
- [x] Ebb: Gunner → Cannoneer; first area damage and reloading for the catalogue (skill `gameplay`)
- [x] Ebb: one hero each with 2 spells, paid with spell power
- [x] `session` interface with the local session (§5.1); view and interface use nothing else
- [x] Battle scene: board, tokens, order bar, exact preview; two players on one device until there is an AI
- [x] `director`: events as animation, speed, skip
- [x] Battle AI in a worker (§6); `npm run sim`
- [x] Tilted view of map and board, height as raised columns, turns in steps of 60° (D21)
- [x] Battle difficulty: four levels through search budget and error rate, chosen before a battle (GD §7), as is a second player on the same device
- [x] Hardest battle level: plays three turns of the enemy ahead (61 to 39 % against the search of `hard` without mistakes, 160 battles)
- [x] Hint button: shows what the strongest AI would do with this turn, as a preview
- [x] Values on the tokens (health, armour, range); tapping a squad shows where it can go and strike in its next turn
- [x] Undo a move, until the squad does something else
- [x] 15 % luck on damage, on trial; the preview names both ends (D23, GD §10)
- [x] Automatic: hand the own side to the AI during a battle and take it back (GD §6)
- [x] Turns end by themselves once nothing is left to do; coloured hexes for moves, a bow for ranged squads
- [x] Wait, defend, retreat (GD §6)
- [x] Battle report: up to three turning points, and what would have been better (GD §7)
- [x] The AI leaves a hopeless battle: 8 instead of 11 rounds (GD §6)
- [x] White flag: squads that give up show it, so the end of the battle explains itself
- [x] 6 puzzle-like practice battles that double as a tutorial: flanking, distance, holding a gap, height and cover, push and pull off a cliff, area damage and order
- [ ] Balance: win rates 45–55 % between the factions. Reached on average (54 to 45 %), 8 rounds too; open: the gap between dry and flooded ground

**Exit:** does the maintainer still want to play another one after 10 battles? Answer GD §10, question 1.

## Phase 3 – The world map → v0.3

*Explore, build, recruit and fight against neutral guards and the Drowned. No rivals yet.*

- [x] World state with `controllers` (§5.1), rounds, hero movement with pathfinding, fog of war and `viewFor`
- [x] A hand-made map of 40 × 30 with regions and outposts
- [x] Resources by role, income, upkeep
- [x] City: slots, buildings, recruiting; city screen in HTML
- [x] Heroes: experience, skill choice; squads: experience, evolution (names for squads: later)
- [x] World map → battle → back, with losses, routed squads and returning heroes
- [x] Rule modules (§7.2); first module: terrain cycle. Ebb: tide calendar, flooding
- [x] Neutral guards who hold places, with a reward
- [x] Places to find with choices; module: neutral spawns (Ebb: wrecks after the tide, held by the Drowned)
- [x] Saves: IndexedDB, 10 turns back, export and import, first migration test; `npm run replay`
- [x] Readings in the game: frame rate, answers of the AI, storage (switch on the title screen)
- [ ] Check frame rate and storage on a real iPhone and Android phone (§2 "Reconsider if")

**Exit:** does the flood lead to interesting plans (GD §10, question 3)? Do saves survive a week on the iPhone?

## Phase 4 – Rivals → v0.4, first complete game

*A whole game against one to three AI factions that explore, build and attack.*

- [x] Faction turns one after another, including an attack in the middle of a rival's turn; heroes fight each other, cities change hands
- [x] World AI: expand, build up, defend
- [x] World AI: attack, retreat, plan with module forecasts
- [x] World difficulty: four levels for AI and economy, set separately from the battle level when a game starts (GD §7)
- [x] Show rivals' turns: what they do in sight, and lines in the log
- [x] Slimmer interface: map and board fill the screen, figures are carried or sent with two taps, an arrow marks whose turn it is
- [x] Scout reports, rumours
- [x] War, truce and peace with visible reasons
- [x] Quick battle with forecast
- [x] Time limit per turn for people, can be set or switched off; when it is up, the AI finishes the turn (GD §10, question 5)
- [x] Hot seat: choose person or AI per faction, handover screen, battle between two people (§5.1, GD §4.8)
- [x] Victory by domination, defeat, end screen
- [x] Free cities and garrisons that keep up with whoever attacks them (GD §4.2)
- [x] Offer of surrender
- [x] AI vs. AI over whole games: every game ends, none crashes (`npm run world`)

**Exit:** does the maintainer finish a game voluntarily? Are defeats understandable? GD §10, question 4.

## Phase 5 – Breadth and balance → v0.5 to v0.8

First the second story, because errors in the pack format get more expensive with every faction:

- [ ] Maintainer: topic of the second story (§16); then its design document
- [ ] Second story, small: 2 factions, 1 map, own look. Every change it needs in `src/` is made generic
- [ ] Story choice on the title screen, download and offline storage per story

Then the first story in full:

- [x] Salt Order: salt lines (ability `barrier`), four units of tier 1, two single battles
- [x] Salt Order: figures, tier 2, two heroes with spells, skills, buildings, a start on the drawn map "Three Banners" for all three factions
- [ ] Salt Order: tier 3 with forks and four extensions. Without it the Order falls behind after about day 20: out by day 50 in 5 of 12 games on Three
  Banners (seeds 1–12), League 1, Deepfolk 2. Then measure again; most of these games also last longer than 50 days
- [ ] Salt Order: battles against the Deepfolk and the League. Tier 1 with heroes (64 battles, seed 2000): 66 and 39 %, on dry ground 81 and 22 %, on flooded
  50 and 56 %. No single value moved only one of them; belongs to the balance of dry against flooded. Battles take 9–11 rounds (goal 5–8)
- [ ] Crests for all factions (Ebb §5): nothing in the engine draws one yet
- [ ] Reefgrowth: units, buildings, growth, split and merge, AI weights
- [x] Tier 3 with forks for the League and the Deepfolk (the other factions bring theirs along)
- [x] Balance of the factions on the world map: 11 to 8 for the League with 13 open (32 games, seeds 1–32, 50 days); before the heroes for hire marched
  closer to each other it was 15 to 6. Measure again after every change of values
- [x] Something to spend on later: tier 3 and a second hero for hire. AI games now end by day 33 (median) with 1000–5000 gold left
- [x] Tribute, trade
- [ ] Alliances: there is a map with three factions now (Three Banners)
- [x] Victory condition: ritual (Ebb: Tidal Heart)
- [x] Map generator from a seed, with a fairness check of start positions
- [x] Tune the four levels for world and battle. Each beats the one below. Whole games won: normal 11 to 0 against easy, hard 7 to 3 against normal (16 games each),
  hardest 30 to 15 against hard (64 games). Battles (80 each): 65, 56 and 58 %. Mixing needs no values of its own: the battle level counts only against a person
- [x] Balance of the factions at the upper levels: the harbourmaster marches 12 instead of 11. League to Deepfolk in 32 games each (seeds 1–32, 50 days):
  normal 12 to 11 (before 11 to 8), hard 8 to 9 (before 7 to 12), hardest 10 to 12 (before 8 to 14)
- [ ] Final artwork for Ebb (Ebb §5; figures for all three tiers of the first two factions are done), `docs/ASSETS.md`
- [x] Sound and music (D44, D63)
- [x] Full keyboard control, contrast, reduced motion (§11)

Then playing together in the LAN (§5.1, GD §4.8):

- [ ] Relay in Go (`host/`): deliver the game, join code, seats, pass messages on; Go tests with several clients
- [ ] Hosting session in the browser: check commands from the others, send each their filtered view, continue after a reload
- [ ] LAN session in the browser: join, pick a faction, waiting display, reconnect, AI takes over
- [ ] Try it on real devices: Mac as host, iPhone and Android phone as players; macOS and Windows firewall prompts
- [ ] Builds of the relay with the game inside for macOS, Windows and Linux, attached to the release; explain the warning for unsigned programs

**Exit:** GD §10, question 5. Have at least 3 people who are not the maintainer finished a game? Do both stories run without story-specific code in `src/`?

## Phase 5b – The Arena: nothing but battles → v0.16

Asked for by the maintainer on 2026-12-24. The world map pauses: it stays playable, but gets nothing new until the battles are fun. Since 0.32.0 it is out of the game (D83).

- [x] Obstacles (barrels to kick, walls against shots, crates, pillars) and chasms to push enemies into (GD §6)
- [x] Battles in three dimensions with free models (D40, D41)
- [x] Story "The Arena": six factions with five roles in three ranks, seven wide boards
- [x] Ladder: from one squad to twelve, one joins before each battle, ranks by experience
- [x] Battlefield turns freely, nothing gets dark when zoomed out
- [x] Sound of battle (D44)
- [x] Four more roles for each faction, unlocked by victories (`docs/stories/arena.md` §1)
- [x] Decide about Unity: we stay with three.js (D46)
- [x] Look L1: light from the surroundings, contact shadows, switch for the picture (`docs/LOOK.md` §2)
- [x] Look L2: metal, grain, a mood for each board (D50)
- [x] Look L3: particles and halos (D49)
- [x] Look L4: weight of a blow, camera, livelier figures
- [x] Look L5: real glow, on trial with "Picture: rich"
- [ ] Maintainer: keep the glow or take it out again? (`docs/LOOK.md` §2)
- [x] Gems step 1: recruiting and rising for gems, one of two talents, harder battles for more, 10 fighters at most (`docs/stories/arena.md` §6)
- [x] A new board for each battle, the same for both sides (`docs/stories/arena.md` §2)
- [x] Gems step 2: levels, a team that stays, leagues without an end (`docs/stories/arena.md` §6, D51)
- [x] Fighters can be let go for half of their price (`docs/stories/arena.md` §1)
- [x] Gems step 3a: a third talent on the third rank (`docs/stories/arena.md` §3)
- [x] Gems step 3b: two fighters merge into a colossus (`docs/stories/arena.md` §6)
- [x] Equipment between the battles (`docs/stories/arena.md` §7, D53)
- [x] Traps that somebody sets (GD §6, D54)
- [x] Levers that change the ground (GD §6, D55)
- [x] Bosses (GD §6, D56, `docs/stories/arena.md` §8)
- [x] A second currency that only bosses bring, for pieces with abilities (`docs/stories/arena.md` §9)
- [ ] Decide about an Android app from the same code (`docs/UNITY.md` §5, step 2)
- [x] Ground that hurts: spikes to push enemies into (GD §6)
- [x] Fire that stays on the ground (GD §6, D52)
- [x] Room for code: only the parts of Phaser in use, loaded on demand (D57)
- [x] The ground breaks around a boss below half health (D58)
- [x] Free battles, also for two people on one device (`docs/stories/arena.md` §1)
- [x] Fighters have names and remember their deeds (D59)
- [x] Slippery ground, and the frozen lake (GD §6)
- [x] Ground that heals once, and the healing springs (GD §6)
- [x] The stone circle: battles that are won by holding the middle (GD §6, D60)
- [x] The edge of the board closes in, since 0.30.0 from round 10 on (GD §6, D61)
- [x] Battle of the day, the same for everybody, with a result to pass on (`docs/stories/arena.md` §1, D62)
- [x] Earlier armies and their best fighters stay in a chronicle (`docs/stories/arena.md` §1)
- [x] Music, one piece for each faction (D63)
- [x] Line-up: the player puts the own squads in place before a battle (GD §6, D64)
- [x] Rivals: enemies with a name who come back; taken out again on 2026-12-26, the maintainer does not need them (D65)
- [x] Practice: six lessons for kegs, chasms, ice, levers, hills and hooks (`npm run lessons`)
- [x] Badges: goals within one battle, kept by the device (`docs/stories/arena.md` §1, D66)
- [x] Hills on the boards, and the heights (`docs/stories/arena.md` §2)
- [x] Music and sounds each have a volume, in the camp and in the battle menu
- [x] An army of your own in free battles (GD §6, `docs/stories/arena.md` §1, D71)
- [x] A law for each league (GD §6, `docs/stories/arena.md` §1, D70)
- [x] Two ways to the next battle: another place, another faction (GD §6, D69)
- [x] Wagers: a gem on doing more than winning (GD §6, `docs/stories/arena.md` §1, D68)
- [x] Ground that gives way, and the rotten walkways (GD §6, `docs/stories/arena.md` §2)
- [x] Chests in the middle of the board, for whoever wins (GD §6, D72)
- [x] Gates that lead across the board, and a place for them (GD §6, D73)
- [x] Orders: each faction has one, once in a battle (GD §6, D74)
- [x] Onslaught: one army against eight waves, with a record for each faction (GD §6, D75)
- [x] Challenge: a free battle passed on to a friend as a link, with the result to beat (GD §6, D76)
- [x] Spiked posts: obstacles that hurt whoever is shoved against them (GD §6)
- [x] Currents that take somebody along, and the rapids (GD §6, D77)
- [x] A second order for each faction, chosen before the battle (GD §6, D78)
- [x] Boons between the waves of the onslaught, one of three to choose (GD §6, D79)
- [x] Puzzles: win in one round, checked by a program (GD §6, D80)
- [x] The camp has a menu instead of one long page, asked for by the maintainer (GD §6)
- [x] A page for each fighter, with the tree of talents and the equipment
- [x] Decisions in the camp can be taken back until the next battle (D82)
- [x] The three altars: a place with three circles to hold (GD §6, D81)
- [x] Three more laws for the leagues: flood, gold rush, war cries
- [x] Six more puzzles, with a river and with rotten planks
- [x] The world map is out of the game, asked for by the maintainer (D83)
- [x] Three more plans of the enemies and three more laws: storm, sappers, fortress; weariness, hush, palisades
- [x] Ground that changes by itself and the clockwork, and the icy river (GD §6, D88)
- [x] The Great Ebb rests, without single battles and practice, and Phaser with it, asked for by the maintainer (D87)
- [x] Animations at 1× on large screens too, asked for by the maintainer
- [x] A tap on a free hex tells what its ground is like, asked for by the maintainer (GD §6)
- [x] The place of a battle is drawn for each game and league (GD §6, D84)
- [x] Enemies with a plan, and laws for a single battle (GD §6, D84)
- [x] Stones that fall from the sky, the starfall and a law with them (GD §6, D85)
- [x] Captains whose fall decides the battle, and the throne court (GD §6, D86)
- [x] Gusts that move everybody, and the windy ridge (GD §6, D89)
- [x] Reserves that come from the flank, and the crossroads (GD §6, D90)
- [x] Three more plans and three more laws: trappers, swarm, old guard; gale, late riders, hill country
- [x] Practice: four more lessons for spiked posts, currents, gates and captains; a single battle can have captains too
- [x] Practice: four more lessons for wind, spikes in turn, captives and burning wood
- [x] Six more puzzles, with two pairs of gates, water under ice and a lever behind a gate
- [x] Grounds with a surface of their own, patches of colour, flowers, high bushes and drifts, asked for by the maintainer (LOOK §2, L6)
- [x] Chests say what they are good for: beside one, when it is opened and afterwards, asked for by the maintainer; none in free battles, where nothing can be won
- [x] From high ground an attack at a distance goes one hex further, asked for by the maintainer (GD §6)
- [x] Captives who fight for whoever frees them, and the dungeons (GD §6, D91)
- [x] Mist that comes and lifts and shortens every shot, and the misty moor (GD §6, D92)
- [x] Three more plans and three more laws: lookout, raiders, jailers; fog, prisoners, machinery
- [x] Wood burns down and sets fire to what is around it, and palisades, asked for by the maintainer (GD §6)
- [x] Engines that whoever stands beside them can fire, and the arsenal (GD §6, D93)
- [x] Undergrowth that spreads and burns down, and the wild garden (GD §6, D94)
- [x] Three more plans and three more laws: besiegers, thornkeepers, mirror image; siege, crowned heads, drumbeat
- [x] Practice: four more lessons for ballistas, brambles, mist and rotten boards
- [x] Six more puzzles, with ballistas and with brambles that burn
- [ ] More that only this mode can do (`docs/stories/arena.md` §5), after the maintainer has played it
- [ ] The Great Ebb in three dimensions as well, if the maintainer likes the look

**Exit:** does the maintainer want to play one more battle after each battle?

## Phase 6 – Story → v0.9

- [ ] Script for events, dialogue and mission goals as data
- [ ] World map tutorial as the first mission
- [ ] Campaign Act 1 (Harbour League, 4–5 missions, Ebb §1)
- [ ] Event texts in German and English

**Exit:** does someone who has never played such a game understand the first mission without help?

## Phase 7 – Version 1.0

- [ ] Phone polish: touch, small screens, battery
- [ ] Tests in Firefox and Safari
- [ ] Decide on native packages (§10); macOS first if so
- [ ] README with pictures, contribution guide, issue templates
- [ ] Two weeks without new features, bugs only; release v1.0.0

## Reach – getting known (alongside the phases)

First a good first impression, then people. No paid ads, no tracking, no accounts in social networks. Everything visible outside the repository is the maintainer's call.

- [x] R1 Page: description, link preview with a picture, facts for search engines (JSON-LD), text without JavaScript, `robots.txt`, `sitemap.xml`,
  `llms.txt` for agents, pictures for the install dialog, honest README
- [ ] R2 Maintainer (description and topics of the repository are set): Google Search Console (proof file `public/google….html` is there and has to stay; then hand in `sitemap.xml`) and Bing Webmaster Tools
- [x] R3 Game: "Recommend" with `navigator.share`, copying the link as a fallback, in a calm place (title screen, end of a tournament)
- [ ] R4 After 1.0, maintainer: directories of free and open-source games, itch.io, one Show HN

## Later (unordered)

More stories · guide and check for stories by others · Wreckwalkers · Deepfolk, Salt Order and Reefgrowth campaigns · alliance victory and the Undertow as final battle ·
scenario editor · daily puzzle battle · chronicle export · more languages · app stores
