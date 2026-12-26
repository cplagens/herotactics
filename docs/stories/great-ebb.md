# Story: The Great Ebb (Die Große Ebbe)

Story id: `great-ebb`. Status: draft 0.2 (2026-12-22). First story for Herotactics. **Rests since 0.33.0:** in the repository, but not in the built game (ARCHITECTURE §15, D87). The general rules are in
[GAME_DESIGN.md](../GAME_DESIGN.md) (GD); this document holds only what belongs to this story. Contains spoilers.

**The sea has vanished. On the bare seabed, five peoples race for a new continent, and the water is coming back.**

## 1. World and story

### 1.1 Premise

Seven years ago the sea withdrew in a single night: **the Great Ebb** (*die Große Ebbe*). It left behind
**the Bed** (*der Grund*): plains of salt, coral forests, trenches, thousands of wrecks and the ruins of cities no
one had known about. The old coasts are dying. Whoever wants to live moves down.

But the tide still breathes. Every few weeks the **spring tide** (*Springflut*) covers the lowlands, and each one
reaches a little higher than the last.

Why this instead of classic fantasy: it explains on its own why everyone starts at the same time, why the map is
unexplored, why ruins and treasure lie around, and why the game has a natural end. It leaves room for magic,
monsters and heroes, and it looks different from its models.

### 1.2 The secret (spoiler, revealed over the campaign)

- In the deepest trench lies **the Undertow** (*der Sog*), which has fed on everything that drowned since the beginning.
  The sea was not its home but its **lock**.
- Deepfolk priests used the **Tidal Heart** (*das Gezeitenherz*) to pull the sea away and dry the Undertow out.
  It half worked. Now it is starving, and it sends **the Drowned** (*die Ertrunkenen*) ashore to feed.
- The rising spring tides are the Heart failing.

Each faction knows a different piece and draws a different, understandable conclusion. There is no evil faction,
only the Undertow.

### 1.3 Three endings

| Ending | What happens | Price | Path |
|---|---|---|---|
| **The sea returns** | The Undertow is locked in again | The new cities on the Bed are lost | Tidal Heart |
| **The Bed stays dry** | The new continent remains | The Undertow must be killed; the old coasts die | Domination |
| **The shared tide** | Sea and land alternate, both can live | Needs allies you did not destroy | Alliance |

### 1.4 How it can grow

One campaign per faction tells the same months from another side. Later chapters: the trench, the old coasts,
the first city below. Stand-alone scenarios and events need only content files, no code.

## 2. Factions

| Faction | Who | Wants | Signature mechanic | Weakness | Difficulty |
|---|---|---|---|---|---|
| **Harbour League** (*Hafenbund*) | People of the stranded ports: traders, whalers, gunners | Trade routes, land | **Trading posts:** buys squads at once with gold, trades resources at good rates | Expensive upkeep, no healing on the world map outside cities (in battle its doctors do heal) | easy |
| **Deepfolk** (*Tiefenvolk*) | The people who lived in the sea | The water back | **Call water:** floods single hexes in battle and on the map, heals and moves fast there | Slow and fragile on dry, high ground | medium |
| **Salt Order** (*Salzorden*) | Monks who see the Ebb as a judgement | To guard the Bed, fend off everyone | **Salt lines:** draws barriers in battle; its constructs do not tire but need repairs | Slow, few squads | easy–medium |
| **Reefgrowth** (*Riffwuchs*) | A shared mind of coral and fungus, adapting to dry land | To grow | **Growth:** its territory spreads as terrain; squads can split and merge | Weak away from its growth, fire | hard |
| **Wreckwalkers** (*Wrackläufer*) | Nomads in walking ship hulls | To find the way home | **Walking city:** the base itself moves | One base, few reserves | hard |

**The Drowned** are the neutral threat: they rise from wrecks after every spring tide and are drawn to the strongest
faction. That slows down a runaway leader within the story. Playable later, if at all.

- **First playable version:** Harbour League against Deepfolk (dry against wet, the clearest contrast), plus the Drowned.
- **Version 1.0:** adds Salt Order and Reefgrowth. **After 1.0:** Wreckwalkers, because a moving base needs its own rule module.

## 3. Units

Unit lines of the first two factions (tier 1 → 2 → 3a / 3b):

| Harbour League | Role | Deepfolk | Role |
|---|---|---|---|
| Dockhand → Pikeman → Wavebreaker / Boarder | Front, holds hexes | Tideguard → Shellguard → Reef Wall / Breaker | Front, stronger in water |
| Harpooner → Whaler → Chain Thrower / Hunter | Ranged, **pulls** 1 hex | Eel → Stormeel → Lightning Coil / Hunting Eel | Fast, flanks |
| Gunner → Cannoneer → Mortar / Broadside | Area, needs reloading | Singer → Tidecaller → Maelstrom / Lullaby | **Pushes**, floods hexes |
| Ship's Doctor → Barber → Surgeon / Quartermaster | Support | Jellyfish → Drifter → Veil / Bloom | Poison, blocks space |

Tier 3 comes from four extensions per faction, two for each building of tier 2, and a city can have only one of each two:

| Building | Extension | Offers |
|---|---|---|
| Drill Yard | **Sea Wall** or **Boarding Dock** | Wavebreaker + Deep Hunter, or Boarder + Chain Thrower |
| Gun Foundry | **Siege Works** or **Gun Deck** | Mortar + Surgeon, or Broadside + Quartermaster |
| Shell Forge | **Coral Bastion** or **Hunting Grounds** | Reef Wall + Lightning Coil, or Breaker + Hunting Eel |
| Tide Hall | **Vortex** or **Still Water** | Maelstrom + Bloom, or Lullaby + Veil |

The Drowned, neutral, wade through silt and shallows at full speed but are slow everywhere:

| Unit | Role |
|---|---|
| **Waders** (*Watende*) | Slow front, **pull** 1 hex |
| **Netters** (*Netzwerfer*) | Ranged 3, **poison** |
| **Bosuns** (*Bootsleute*) | Tough and strong, **push** 2 hexes |

Salt Order, tiers 1 and 2; tier 3 is still open. Two single battles: *The Salt Line* against the League, *The Dry Ford* against
the Deepfolk:

| Line | Role |
|---|---|
| **Pillars of Salt** (*Salzsäulen*) → **Monoliths** (*Monolithen*) | Construct, front: tough, but acts last of all, **push** 1, then 2 hexes |
| **Line Drawers** (*Linienzieher*) → **Ward Drawers** (*Bannzieher*) | Reach 2. **Salt line** (barrier): keeps enemies out of 3, then 5 hexes for this round and the next, reloads for 2 turns |
| **Salt Slingers** (*Salzschleuderer*) → **Lye Casters** (*Laugenwerfer*) | Ranged 3, **dry** shallows and silt into salt, reload for 1 turn. Tier 2 also **poison** 4 for 2 turns |
| **Bell Ringers** (*Glöckner*) → **Bell Wardens** (*Glockenhüter*) | Support: **shield** 9, then 13 before the blow, no healing, reload for 1 turn |

Buildings: Salt Quarry (pillars, line drawers) → Hall of Statues (their tier 2); Drying House (slingers) → Chapter House (tier 2 of slingers
and ringers); Belfry (ringers, healing).

Heroes: one from the beginning, another one for hire (450 gold, 1 pearl). Breath 4, every spell costs 2:

| Hero | Strength | Spells |
|---|---|---|
| **Harbourmaster** (*Hafenmeister*), League | Tough, stands at the front | **Anchor Chain** (*Ankerkette*): pulls 3 hexes. **Breakwater** (*Wellenbrecher*): shield of 14 |
| **Oracle** (*Orakel*), Deepfolk | Ranged, fast in water, fragile | **Surge** (*Flutwelle*): pushes 3 hexes. **Wellspring** (*Quell*): heals 16 |
| **Lightkeeper** (*Leuchtturmwärterin*), League, for hire | Fast, sees far, shoots, fragile | **Signal Flare** (*Signalrakete*): 9 damage around a hex. **Seaman's Tonic** (*Seemannstrunk*): heals 12 |
| **Kelp Warden** (*Tangwächter*), Deepfolk, for hire | Tough, stands in front | **Undertow** (*Sog*): pulls 2 hexes. **Ink Cloud** (*Tintenwolke*): poison 5 for 3 turns |
| **Abbess** (*Äbtissin*), Salt Order | Walks behind the pillars, steady but slow | **The Great Line** (*Der Große Strich*): barrier of 5 hexes. **Salt in the Wound** (*Salz in die Wunde*): poison 5 for 3 turns |
| **Stylite** (*Säulenheiliger*), Salt Order, for hire | Shoots, sees far, fragile | **Banishment** (*Verbannung*): pushes 3 hexes. **Sermon from Above** (*Predigt von oben*): shield of 12 |

Skills (`stories/great-ebb/skills.ts`): per faction three paths of three steps. Squads of tier 1 become tier 2 with 150 experience, that is two or
three won battles against the Drowned; tier 2 becomes tier 3 with 250.

## 4. World rules and resources

Terrain: salt plain, sand, coral forest, reef, silt, shallows, trench. Deepfolk pay double on salt and sand, but only 1 in
silt and shallows; flooding a hex turns salt, sand or silt into shallows. To find: wrecks, ruins, springs, old roads.

### 4.1 Tide calendar (module: terrain cycle)

Always visible at the edge of the screen, 12 days ahead.

- Every **12 days** a spring tide floods the lowlands for **2 days**. At first only height 0; the line rises in later cycles.
- In the game: first on day 12, the line rises to height 1 on day 60 and to height 2 on day 108 (`stories/great-ebb/modules.ts`).
- Flooded: all low ground becomes shallows. Deepfolk and the Drowned get faster, others crawl and lose 15 % health each morning
  outside of a city. Dams for cities on low ground: not yet, every city protects. When the water falls, six new wrecks lie on the Bed, at least
  four hexes from any city. The Drowned hold three of them, in greater strength after each tide. The next tide takes away what is left.
  That the Drowned walk and go for the strongest faction waits for the rivals (Phase 4).
- Ten more places to find lie on the map from the start, the same four kinds for both sides (`stories/great-ebb/finds.ts`).
- From about day 100 the tide reaches height 2: the endgame. That gives a game a foreseeable length.

Planning around it (raid while the ford is dry, trap an army on an island) is the most distinctive thing about the game.

### 4.2 Resources

Four, each with one clear job:

| Resource | For | From |
|---|---|---|
| **Gold** (`money`) | Recruiting, trade, diplomacy | Cities, trade |
| **Salvage** (*Treibgut*, `build`) | Buildings, repairs | Wrecks, outposts |
| **Fresh water** (*Süßwasser*, `upkeep`) | Upkeep of squads, city growth | Springs, cisterns |
| **Pearls** (*Perlen*, `rare`) | Magic, top-tier squads | Rare sites, ruins |

Fresh water limits army size: whoever wants more must hold springs. That creates places worth fighting over.

First world map: **The Three Fords** (`maps/threeFords.ts`). A trench splits it from north to south; high and dry in the west (League),
low and wet in the east (Deepfolk), about five days from city to city. In the north, as far from both, lies a **free town** that the
Drowned hold; they and the three guards of the middle fords keep up with whoever comes (GAME_DESIGN §4.2). Outposts: market, wreck, spring, pearl bank.

Second: **New Shores** (*Neue Ufer*, `maps/newShores.ts`), a recipe that draws a new map for every game (GAME_DESIGN §4.2). The same kinds of places,
each about as many days from home for both sides, the free town and the strong guards in the middle. Who begins on which side is drawn too; the
League always finds high ground around its city, the Deepfolk shallows.

Third: **Three Banners** (*Drei Banner*, `maps/threeBanners.ts`), drawn as well, for League, Deepfolk and Salt Order in a triangle. Seven outposts for
each instead of ten; one relic near each city and two in the middle, so the Tidal Heart always takes one from somebody. What both recipes
share is in `maps/drawn.ts`.

Buildings (`stories/great-ebb/buildings.ts`): ten per faction for seven slots, plus four extensions (Salt Order: none before tier 3). Tier 1 needs only gold and salvage; tier 2 units and
their buildings cost a pearl each, so the way to them leads through a pearl bank (the Deepfolk can also grow a pearl garden).

### 4.3 Victory conditions

- **Domination** as in GD §4.7.
- **Tidal Heart** (ritual): hold 3 of 5 relics, then protect the ritual for 8 days. On the Three Fords two relics lie on high ground in the west, because every flood
  lets the Deepfolk swim far into it, two in the east and one in the south between both.
- **Alliance:** all surviving factions defeat the Undertow together.

Spell power is called *breath* (*Atem*). On lowland boards the water rises from battle round 8.
Difficulty levels: *Flaute*, *Brise*, *Sturm*, *Orkan*.

## 5. Look and sound

- **Style: an old nautical chart come to life.** Ink lines, contour lines, paper tone, one signal colour per faction;
  squads as clear silhouettes on tokens. It fits the theme, is drawn as SVG, stays legible on a phone and
  can be made without a big art team.
- Units are figures like painted miniatures on a stand: `stories/great-ebb/look/figures/`. League: people with hats, tools and iron.
  Deepfolk: fish, turtle, eels, mermaids, jellyfish. Salt Order: monks in hoods with rakes, slings and bells, and statues of salt. Tiers 2 and 3 are recognizable as the same line, with more on it.
- Colour is never the only signal: every faction also has a crest and a token shape.
- Short, dry humour in event texts; the world itself is taken seriously.
- Sound: wind, creaking wood, distant surf; music sparse.
