# The Arena (*Die Arena*)

Nothing but battles. A tournament of twelve, from one against one to twelve against eleven. No world map, no cities: this story exists to make the battle itself
rich, and to try new rules quickly. Pack: `stories/arena/`. All names and ideas are our own.

## 1. The tournament

`arenas.ts`. One squad joins before each battle, chosen from two to five roles; the first is always the fighter. Experience: 45 for whoever is still standing after a
victory, 20 for everyone after a defeat; the second rank needs 90, the third 150 more. A fighter who survives everything is in the third rank after six
victories. The other five factions are the enemies in turn, in an order that differs from game to game.

**Goal for the difficulty:** with two equally good players on both sides, half to three quarters of the battles are won (`npm run ladder -- --player normal`).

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

The same five roles everywhere, so that whoever knows one faction knows what to expect of the next.

| Faction | Way to fight | Fighter | Shooter | Guard | Caster | Champion |
|---|---|---|---|---|---|---|
| Humans | Balanced, with a healer | Swordsman | Crossbowman | Shield guard (push 2) | Priest of light (heal) | Knight |
| Orcs | Hit hard, little armour, long shoves | Brawler | Axe thrower | Battering ram (push 3) | Shaman (poison) | Berserker |
| Dark elves | First to act, fragile | Blade dancer | Shadow archer | Chain warden (pull) | Storm witch (push from afar) | Assassin |
| Demons | Fire that hits everyone, pull enemies close | Imp | Fire spitter (blast) | Hornbearer (push 2) | Tormentor (pull 3) | Fiend |
| Dwarves | Slow, armoured, bombs | Axeman | Bolt marksman | Shieldbearer (barrier) | Runesmith (shield) | Bombardier (blast) |
| Necromancers | Poison and mending | Skeleton warrior | Bone archer | Tomb guard (push 2) | Caller of the dead (poison) | Reaper |

Ranks (`factions/ranks.ts`): health 100 / 122 / 148 %, attack 100 / 115 / 132 %, one more armour in the third. Most kinds gain an ability in the second.

## 4. Look

Toy figures on a floating island in the evening. Faction colours: humans blue, orcs green, dark elves violet, demons red, dwarves gold, necromancers
teal. Put together from free parts (`docs/ASSETS.md`) in `look/models.ts`; higher ranks are larger and carry helmets, capes and better shields.

## 5. Ideas

Bosses larger than one hex · traps and levers · fire that stays on the ground · equipment between battles · a second ladder without end · own sounds per faction
