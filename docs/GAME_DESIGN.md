# Herotactics – Game Design

Status: draft 0.1 (2026-12-22). What the game is; how it is built: [ARCHITECTURE.md](ARCHITECTURE.md); when:
[ROADMAP.md](ROADMAP.md). All numbers are starting values for balancing, not promises.
Agents: read single sections with `node scripts/agent/md-section.mjs docs/GAME_DESIGN.md "<§>"`.

## 1. Pitch and pillars

**The sea has vanished. On the bare seabed, five peoples race for a new continent, and the water is coming back.**

A turn-based strategy game with two levels: a world map played like Civilization, where rival factions move,
build and attack by the same rules as you, and tactical hex battles in the tradition of Heroes of Might and
Magic and Disciples.

Four pillars. A feature that serves none of them stays out.

1. **The world acts.** Rivals explore, expand, bargain and attack. You see it coming if you look.
2. **Every fight is a puzzle you can read.** No hit chances, exact previews. You lose to a better plan, never to a dice roll.
3. **The tide sets the pace.** The map itself changes on a known calendar.
4. **Setbacks, not dead ends.** Losing a battle costs something, but rarely the game.

## 2. World and story

### 2.1 Premise

Seven years ago the sea withdrew in a single night: **the Great Ebb** (*die Große Ebbe*). It left behind
**the Bed** (*der Grund*): plains of salt, coral forests, trenches, thousands of wrecks and the ruins of cities no
one had known about. The old coasts are dying. Whoever wants to live moves down.

But the tide still breathes. Every few weeks the **spring tide** (*Springflut*) covers the lowlands, and each one
reaches a little higher than the last.

Why this instead of classic fantasy: it explains on its own why everyone starts at the same time, why the map is
unexplored, why ruins and treasure lie around, and why the game has a natural end. It leaves room for magic,
monsters and heroes, and it looks different from its models.

### 2.2 The secret (spoiler, revealed over the campaign)

- In the deepest trench lies **the Undertow** (*der Sog*), which has fed on everything that drowned since the beginning.
  The sea was not its home but its **lock**.
- Deepfolk priests used the **Tidal Heart** (*das Gezeitenherz*) to pull the sea away and dry the Undertow out.
  It half worked. Now it is starving, and it sends **the Drowned** (*die Ertrunkenen*) ashore to feed.
- The rising spring tides are the Heart failing.

Each faction knows a different piece and draws a different, understandable conclusion. There is no evil faction,
only the Undertow.

### 2.3 Three endings

| Ending | What happens | Price | Path |
|---|---|---|---|
| **The sea returns** | The Undertow is locked in again | The new cities on the Bed are lost | Tidal Heart |
| **The Bed stays dry** | The new continent remains | The Undertow must be killed; the old coasts die | Domination |
| **The shared tide** | Sea and land alternate, both can live | Needs allies you did not destroy | Alliance |

### 2.4 How it can grow

One campaign per faction tells the same months from another side. Later chapters: the trench, the old coasts,
the first city below. Stand-alone scenarios and events need only content files, no code.

## 3. Factions

| Faction | Who | Wants | Signature mechanic | Weakness | Difficulty |
|---|---|---|---|---|---|
| **Harbour League** (*Hafenbund*) | People of the stranded ports: traders, whalers, gunners | Trade routes, land | **Trading posts:** buys squads at once with gold, trades resources at good rates | Expensive upkeep, no healing in the field | easy |
| **Deepfolk** (*Tiefenvolk*) | The people who lived in the sea | The water back | **Call water:** floods single hexes in battle and on the map, heals and moves fast there | Slow and fragile on dry, high ground | medium |
| **Salt Order** (*Salzorden*) | Monks who see the Ebb as a judgement | To guard the Bed, fend off everyone | **Salt lines:** draws barriers in battle; its constructs do not tire but need repairs | Slow, few squads | easy–medium |
| **Reefgrowth** (*Riffwuchs*) | A shared mind of coral and fungus, adapting to dry land | To grow | **Growth:** its territory spreads as terrain; squads can split and merge | Weak away from its growth, fire | hard |
| **Wreckwalkers** (*Wrackläufer*) | Nomads in walking ship hulls | To find the way home | **Walking city:** the base itself moves | One base, few reserves | hard |

**The Drowned** are the neutral threat: they rise from wrecks after every spring tide and are drawn to the strongest
faction. That slows down a runaway leader within the story. Playable later, if at all.

- **First playable version:** Harbour League against Deepfolk (dry against wet, the clearest contrast), plus the Drowned.
- **Version 1.0:** adds Salt Order and Reefgrowth. **After 1.0:** Wreckwalkers, because a moving base touches almost every system.

## 4. World map (strategic level)

### 4.1 Turn

One round = one day. Factions act one after another, all under the same rules. In your turn: move heroes, build in
each city, recruit, trade, negotiate. Then rivals move. What your scouts can see is shown and can be sped up or skipped;
the rest stays hidden and turns up as rumours. If a rival attacks you, the battle opens in the middle of its turn.

### 4.2 Map

- Hexes with terrain (salt plain, sand, coral forest, reef, silt, trench) and **height 0–3**. Height decides what floods.
- About 40 × 30 hexes for a short game, 64 × 48 for a long one. Hand-made for the campaign, generated from a seed for free play.
- **Regions** of 15–30 hexes each belong to whoever holds the outpost. They give income, sight and borders, so
  territory matters as in Civilization without filling every hex.
- Things to find: wrecks (salvage, risk), ruins (choices), springs, old roads, neutral guards, relics.
- Fog of war: unexplored / explored / in sight. AI factions are bound by it too.

### 4.3 Tide calendar

Always visible at the edge of the screen, 12 days ahead.

- Every **12 days** a spring tide floods the lowlands for **2 days**. At first only height 0; the line rises in later cycles.
- Flooded: paths close, Deepfolk get faster, others must reach high ground or lose movement and some health.
  Cities on low ground need a dam. When the water falls, new wrecks lie on the Bed.
- From about day 100 the tide reaches height 2: the endgame. That gives a game a foreseeable length.

Planning around it (raid while the ford is dry, trap an army on an island) is the most distinctive thing about the game.

### 4.4 Resources

Four, each with one clear job:

| Resource | For | From |
|---|---|---|
| **Gold** | Recruiting, trade, diplomacy | Cities, trade |
| **Salvage** (*Treibgut*) | Buildings, repairs | Wrecks, outposts |
| **Fresh water** (*Süßwasser*) | Upkeep of squads, city growth | Springs, cisterns |
| **Pearls** (*Perlen*) | Magic, top-tier squads | Rare sites, ruins |

Fresh water limits army size: whoever wants more must hold springs. That creates places worth fighting over.

### 4.5 Cities

Few but important: 1 at the start, typically 3–5 late in the game. One building at a time, one per slot (6–9 slots depending on
the site, so not everything fits everywhere). Three branches: **economy**, **military**, **lore**. Each faction has two unique
buildings. The buildings also decide which form a squad can evolve into (as in Disciples).

### 4.6 Diplomacy

Kept small: war, truce, peace, alliance; plus tribute, trade and passage. Every rival has a visible attitude **with
reasons** ("you hold our spring: −20"). Rivals grow wary of the leader. No sudden betrayal: a broken treaty is announced
one day ahead.

### 4.7 Ways to win and lose

- **Domination:** all rivals destroyed or subjugated.
- **Tidal Heart:** hold 3 of 5 relics, then protect the ritual for 8 days. Everyone is told.
- **Alliance:** all surviving factions allied and the Undertow defeated together.
- **Loss:** no city for 5 days. As long as a hero lives, a city can be retaken.

## 5. Heroes and squads

- **Heroes** lead up to **6 squads**, fight on the board themselves and learn on level-up: always a choice of 2
  skills, no random junk. Three paths per faction (war, magic, world). At most 4 heroes per faction.
- **Squads** are individuals, not stacks of 500: one health bar, experience, a name. They evolve in 3 tiers, with a
  fork at tier 3. You get attached to them, small numbers stay readable, and doubling the stack is no longer the best plan.
- A squad at zero health is **routed**, not dead: with a won battle it returns with 1 health and a scar until healed in a city.
  With a lost battle, routed squads are gone, but those who retreated in time are safe.
- A defeated hero is back in the nearest city after 5 days, or is held for ransom.

Unit lines of the first two factions (tier 1 → 2 → 3a / 3b):

| Harbour League | Role | Deepfolk | Role |
|---|---|---|---|
| Dockhand → Pikeman → Wavebreaker / Boarder | Front, holds hexes | Tideguard → Shellguard → Reef Wall / Breaker | Front, stronger in water |
| Harpooner → Whaler → Chain Thrower / Hunter | Ranged, **pulls** 1 hex | Eel → Stormeel → Lightning Coil / Hunting Eel | Fast, flanks |
| Gunner → Cannoneer → Mortar / Broadside | Area, needs reloading | Singer → Tidecaller → Maelstrom / Lullaby | **Pushes**, floods hexes |
| Ship's Doctor → Barber → Surgeon / Quartermaster | Support | Jellyfish → Drifter → Veil / Bloom | Poison, blocks space |

## 6. Battle (tactical level)

- **Board:** 11 × 8 hexes, built from the terrain of the world hex, including height and water. A 2-row setup zone per side.
- **Order:** by initiative, the queue for this and the next round is always visible. **Wait** moves a squad back once per round.
- **A turn:** move and one action (attack, ability, spell, defend). Each squad has 1 normal attack and 1–2 abilities, no more.
- **No randomness in combat.** The preview shows exactly what happens, including the counterattack.
  Tension comes from order, position and the opponent's plan.
- **Position counts:** flanking +25 %, high ground +15 %, one counterattack per round, zones of control.
  Cover against ranged attacks behind coral and wrecks.
- **Moving others** is the common language of all factions: pull, push, swap, block. Water, trenches and salt lines make it
  dangerous.
- **Magic:** heroes have *breath* (*Atem*), 1–2 spells per battle that matter instead of ten small ones.
- **Goals other than wiping out:** hold a point, break through, save someone, survive until the flood. From round 8 the
  water rises on lowland boards, so no battle drags on.
- **Target:** 5–8 rounds, 3–8 minutes.
- **Quick battle:** the same AI plays both sides. You see the forecast beforehand, and may play it yourself if you dislike
  the result.
- **Retreat** is possible from round 2 and costs the slowest squad's health, not the army.

Formula (integers only): `damage = max(1, attack − armour) × modifiers`, modifiers added together as percentages.
A squad below half health deals 25 % less.

## 7. Challenging, not frustrating

| Source of frustration | Our answer |
|---|---|
| "Unlucky!" | No dice in combat; exact preview |
| Attack out of nowhere | Scout reports with direction and rough strength; every rival army must cross visible regions |
| One mistake ruins 3 hours | Autosave each turn, **go back up to 10 turns**; routed instead of dead; heroes return |
| Slip of the finger | Undo moves until something new has been revealed; confirmation for attacks |
| The AI cheats | It sees and pays the same as you. If a difficulty level gives bonuses, the menu lists them |
| Long won, still 2 hours to go | Rivals offer surrender once you clearly dominate; the endgame is limited by the tide |
| Tedious routine | Quick battle, build queues, "next hero who can move" button |
| No idea why I lost | Battle report: three turning points and what else was possible |

**Difficulty** changes mainly how well the AI plans, then the economy:

| Level | AI | Economy | For whom |
|---|---|---|---|
| Calm water (*Flaute*) | makes mistakes, rarely attacks first | you +25 % | Story, first game |
| Breeze (*Brise*) | solid, defends well | equal | Default |
| Storm (*Sturm*) | looks further ahead, exploits the tide | equal | Experienced players |
| Hurricane (*Orkan*) | like Storm, coordinates allies | AI +20 % | Who has beaten Storm |

Yardstick: on Breeze, a player who has done the tutorial should win around every second game, and nearly every one with the
help of going back.

## 8. Feature list by priority

- **Must (first complete game):** world map with fog, tide, 2 factions, cities, heroes, tactical battle, strategic AI,
  domination victory, saving, offline, German + English.
- **Should (1.0):** 4 factions, diplomacy, Tidal Heart victory, difficulty levels, tutorial, map generator, first campaign act,
  sound, keyboard and touch, battle report.
- **Could:** remaining campaigns, alliance victory, scenario editor, daily puzzle battle (offline from the date), hot seat,
  chronicle of your game as a map you can export.
- **Won't:** online multiplayer, accounts, purchases, ads, real-time elements, 3D. Hot seat needs no server, so it stays possible.

## 9. Look and sound

- **Style: an old nautical chart come to life.** Ink lines, contour lines, paper tone, one signal colour per faction;
  squads as clear silhouettes on tokens. It fits the theme, is drawn as SVG, stays legible on a phone and
  can be made without a big art team.
- Colour is never the only signal: every faction also has a crest and a token shape.
- Short, dry humour in event texts; the world itself is taken seriously.
- Music and sound late, only CC0 or CC BY material with credits.

## 10. Open design questions

Decide by playing, not by debating. Phase in brackets.

1. Is combat without any randomness still exciting after 20 battles? (2) Fallback: small, visible events on the board.
2. Is 11 × 8 usable on a phone in landscape? (2) Fallback: 9 × 7.
3. Does the flood feel like an opportunity or a nuisance? (3) Knobs: interval, warning time, wrecks afterwards.
4. Is a rival's turn interesting to watch, or do people always skip it? (4)
