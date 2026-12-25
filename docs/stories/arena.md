# The Arena (*Die Arena*)

Nothing but battles. A tournament of twelve, from one against one to twelve against eleven. No world map, no cities: this story exists to make the battle itself
rich, and to try new rules quickly. Pack: `stories/arena/`. All names and ideas are our own.

## 1. The tournament

`arenas.ts`. One squad joins before each battle, chosen from two to five roles; the first is always the fighter. Experience: 45 for whoever is still standing after a
victory, 20 for everyone after a defeat; the second rank needs 90, the third 150 more. A fighter who survives everything is in the third rank after six
victories. The other five factions are the enemies in turn, in an order that differs from game to game.

**Goal for the difficulty:** with two equally good players on both sides, half to three quarters of the battles are won (`npm run ladder -- --player normal`).

**Units to unlock:** four roles are closed at first. What counts are victories in all tournaments on this device, so a new beginning or a lost battle takes
nothing away. Each also has an earliest battle within a tournament. The enemies lead some of them from battle 6 on, whatever the player has.

| Role | Victories | From battle | The decision it brings |
|---|---|---|---|
| Skirmisher | 2 | 3 | Strikes from two hexes, where nobody strikes back: get close and away again |
| Specialist | 5 | 4 | Has what its faction lacked, for example orcs who heal |
| Far shooter | 9 | 6 | Range 4 to 5, but whoever reaches it has it: needs guards |
| Colossus | 14 | 8 | As much health as two others, and slow: where will it be needed in three rounds? |

Measured on 2026-12-25, one fighter of five replaced, AI on both sides, about 60 battles each: champion 75 % won, skirmisher 57, specialist 75, far shooter 78,
colossus 82.

## 2. Boards

Nearly all of the ground of a board is the same. What stands on it makes the difference.

| Board | Size | What it teaches |
|---|---|---|
| Practice yard | 9 × 6 | Kick a barrel before the enemy does |
| The brink | 11 × 7 | Push enemies into the chasm; do not stand beside it |
| Ramparts | 13 × 8 | Walls halve shots; fighters have to go around them |
| Three bridges | 14 × 9 | Narrow ways, and everyone wants to push |
| Powder store | 15 × 9 | One barrel sets off the next |
| Field of pillars | 16 × 9 | Long ways, slow ground that gives cover |
| Coliseum | 17 × 11 | Everything at once |

| Obstacle | Rule |
|---|---|
| Powder keg | Rolls 4 hexes when kicked. Blows up when it hits something, is shot at, or another blast reaches it: 14 attack on it and around it, friend and foe |
| Wall | Half the damage from shots for whoever stands right behind it |
| Crates | In the way until a blast sweeps them away |
| Pillar | In the way, 25 % less damage from shots |

## 3. Factions

The same roles everywhere, five from the beginning and four to unlock, so that whoever knows one faction knows what to expect of the next.

| Faction | Way to fight | Fighter | Shooter | Guard | Caster | Champion |
|---|---|---|---|---|---|---|
| Humans | Balanced, with a healer | Swordsman | Crossbowman | Shield guard (push 2) | Priest of light (heal) | Knight |
| Orcs | Hit hard, little armour, long shoves | Brawler | Axe thrower | Battering ram (push 3) | Shaman (poison) | Berserker |
| Dark elves | First to act, fragile | Blade dancer | Shadow archer | Chain warden (pull) | Storm witch (push from afar) | Assassin |
| Demons | Fire that hits everyone, pull enemies close | Imp | Fire spitter (blast) | Hornbearer (push 2) | Tormentor (pull 3) | Fiend |
| Dwarves | Slow, armoured, bombs | Axeman | Bolt marksman | Shieldbearer (barrier) | Runesmith (shield) | Bombardier (blast) |
| Necromancers | Poison and mending | Skeleton warrior | Bone archer | Tomb guard (push 2) | Caller of the dead (poison) | Reaper |

To unlock (`look/unlocked.ts`):

| Faction | Skirmisher | Specialist | Far shooter | Colossus |
|---|---|---|---|---|
| Humans | Lancer | Grenadier (blast) | Archmage | Iron giant |
| Orcs | Spear hunter (later pulls) | Brewmaster (heal) | Rock hurler | Troll (heals itself) |
| Dark elves | Knife thrower | Veil weaver (barrier) | Night hunter | Obsidian colossus (pull) |
| Demons | Lasher (later pulls) | Blood priest (heal) | Warlock | Behemoth (breathes fire) |
| Dwarves | Hammer thrower | Hook thrower (pull) | Cannoneer | Stone golem |
| Necromancers | Wraith | Plague bearer (blast) | Lich | Bone giant |

Ranks (`factions/ranks.ts`): health 100 / 122 / 148 %, attack 100 / 115 / 132 %, one more armour in the third. Most kinds gain an ability in the second.

## 4. Look

Toy figures on a floating island in the evening. Faction colours: humans blue, orcs green, dark elves violet, demons red, dwarves gold, necromancers
teal. Put together from free parts (`docs/ASSETS.md`) in `look/models.ts`; higher ranks are larger and carry helmets, capes and better shields.

**Sound** (`look/sounds.ts`): steel by default; orcs and demons growl, bones rattle, dwarves fire guns, wardens clink with chains, colossi stamp.

## 5. Ideas

Bosses larger than one hex · traps and levers · fire that stays on the ground · equipment between battles · a second ladder without end

## 6. Proposal: merge squads

Idea of the maintainer on 2026-12-25, not decided yet: several squads of a lower rank become one greater unit.

**In the camp, before a battle:** two squads of at least the second rank become one colossus of the third. Optional, with the values shown before, and final for this
tournament. The figures exist already.

**Why it is a real choice.** Measured on 2026-12-25: the two oldest squads replaced by one, battles 7 to 9, AI on both sides, 180 battles each (about ± 7 points):

| Instead of two squads | Won | Own moves |
|---|---|---|
| Nothing merged | 44 % | 85 |
| Colossus, first rank | 20 % | 71 |
| Colossus, second rank | 29 % | 74 |
| **Colossus, third rank** | **43 %** | 79 |
| Champion, third rank | 40 % | 74 |

Only the third rank is worth two squads; anything less is a trap for the player. Then it is even, and the board decides: one big unit needs less room on the
bridges and makes healing worth more, but strikes once instead of twice, and one push into the chasm loses everything.

**Steps:** (1) one recipe per faction, fighter + guard = colossus, and try whether it is fun. (2) Only then more recipes from two *different* roles, never "three of the
same": that would be collecting, not deciding. (3) If nobody merges, a limit of about eight squads, which also shortens the last battles.

**Technical:** `readLadder()` expects one squad per victory and ids without gaps. The state needs the number of merged squads; tournaments that are running must stay valid.

**Open:** does the recipe come before the 14 victories that unlock the colossus today, and should enemies bring merged ones?
