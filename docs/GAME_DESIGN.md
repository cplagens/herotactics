# Herotactics – Game Design

Status: draft 0.1 (2026-12-22). What the game is; how it is built: [ARCHITECTURE.md](ARCHITECTURE.md); when:
[ROADMAP.md](ROADMAP.md). All numbers are starting values for balancing, not promises.
Agents: read single sections with `node scripts/agent/md-section.mjs docs/GAME_DESIGN.md "<§>"`.

## 1. Pitch and pillars

A turn-based strategy game with two levels, and **one engine for many stories** (§2): a world map played like Civilization, where rival factions move,
build and attack by the same rules as you, and tactical hex battles in the tradition of Heroes of Might and
Magic and Disciples.

Four pillars. A feature that serves none of them stays out.

1. **The world acts.** Rivals explore, expand, bargain and attack. You see it coming if you look.
2. **Every fight is a puzzle you can read.** Every attack hits, and the preview names the least and the most it can do. You lose to a better plan, not to a dice roll.
3. **The world has a pulse.** Each story can change the map on a known calendar; in the first one it is the tide.
4. **Setbacks, not dead ends.** Losing a battle costs something, but rarely the game.

## 2. Stories

The program is an engine, a **story** is what you play. A story brings its own world, factions, units, buildings,
resources, maps, campaign, texts **and look**. Two stories may have nothing in common but the rules in this document.
You choose the story on the title screen; each has its own saves.

| Story | Content | Status |
|---|---|---|
| [The Great Ebb](stories/great-ebb.md) (*Die Große Ebbe*) | The sea has vanished, five peoples race for the seabed | First story, design draft |
| [The Arena](stories/arena.md) (*Die Arena*) | Six factions, one tournament, nothing but battles | In three dimensions, first version |
| Second story, deliberately very different | Small: 2 factions, 1 map. Proves that the engine is generic | Phase 5, topic open (ARCHITECTURE §16) |

Each story has its own design document in `docs/stories/<id>.md`.

## 3. What is fixed and what a story decides

| Area | Fixed for all stories | The story decides |
|---|---|---|
| World map | Hexes, rounds, regions, fog of war | Terrain types, maps, what can be found |
| World rules | A catalogue of rule modules (§4.3) | Which modules are on, and their values |
| Resources | 2–5 resources, each with a role (§4.4) | Names, icons, sources, prices |
| Factions | 2–8, any mix of player and AI | Everything: who, units, buildings, traits, AI character |
| Cities | Slots, one building at a time | Buildings, branches, number of slots |
| Heroes | Up to 6 squads, choice of 2 skills | Classes, skills, spells, name of the spell power |
| Units | Values, tiers with forks, catalogue of abilities | Units, values, evolution, combinations of abilities |
| Battle | Board, order, formula, luck | Terrain, obstacles, battle goals |
| Victory | Catalogue of victory conditions (§4.7) | Which apply, what they are called |
| Look and sound | Layout and controls | Colours, font, map style, figures, effects, music, title screen |
| Texts | Menus, settings | All names, descriptions, dialogues, events |

If a story needs a rule the catalogue lacks, the engine gets a **new generic building block** that any story can use.
There is never a special case for one story in the program.

## 4. World map (strategic level)

### 4.1 Turn

One round = one day. Factions act one after another, all under the same rules. In your turn: move heroes, build in
each city, recruit, trade, negotiate. Then rivals move. What your scouts can see is shown and can be sped up or skipped;
the rest stays hidden and turns up as rumours. If a rival attacks you, the battle opens in the middle of its turn.
With several players, see §4.8.

**Scout reports:** each morning one hears of every army of an enemy that nobody sees but that could reach a city in two days: from which side, how far, and
whether it is weaker, about equal or stronger than one's own strongest hero, never where exactly. **Rumours:** when a city changes hands or a
hero is routed out of sight, everyone hears that it happened, not where.

### 4.2 Map

- Hexes with terrain from the story and **height 0–3**. Terrain is a set of properties: movement cost, cover, danger, passable for whom.
- About 40 × 30 hexes for a short game, 64 × 48 for a long one. Hand-made for the campaign, generated from a seed for free play.
- **Drawn maps:** a story may bring a recipe: shares of ground, spots to begin at, places near each start (by days of travel) and in the
  middle. The number of the map decides everything, so the same number always gives the same map. It is fair by days of travel with each
  faction's own first hero, not by distance: the sums of the ways may differ by at most 8 %; otherwise another draft is tried.
- **Regions** of about 30 hexes (everything within 3 hexes of an outpost or a city, up to the next one) belong to whoever holds
  the outpost. Entering an outpost takes it. They give income, sight and borders, so
  territory matters as in Civilization without filling every hex.
- Things to find: treasure with risk, places with choices, resource sites, roads, neutral guards, relics.
- **Places with choices:** whoever stands on one reads a few sentences and picks one of two or three choices, then the place is gone.
  Price and effect stand beside each choice before it is made: resources, experience, healing or harm (a percentage, never the last
  point), new ground, or a squad that joins. One choice is always open, however poor the player is. Walking on without choosing is allowed.
- **Neutral guards** hold a hex, mostly an outpost. They never move and nobody gets past them: entering their hex starts a battle, and
  whoever wins stands on it and finds the reward. Once seen, their squads and the reward are known. They keep their losses, the rest
  heal 34 % per day.
- **Garrisons that keep up:** some guards are always about as strong as whoever attacks them: others of their kind join them for the battle until
  they reach a share of the might of that army (set by the story, e.g. 100 %) or eight squads. Who will be there stands on the card before the
  attack. So there is a fight worth its name on every day, not only against a rival.
- **Free cities** belong to nobody who plays and are held by such a garrison. Whoever beats it has a second city: losing one no longer ends a game.
- Fog of war: unexplored / explored / in sight. Out of sight, a place stays on the map as it was last seen: who holds it now, or whether the
  guards are still there, shows only at the next look. Whoever loses an outpost knows it at once, and what a rule module puts on known ground is told to all. AI factions are bound by it too. A hero sees 4 hexes far, one more for each
  level of height they stand on.
- **Travel:** a hero has movement points for each day (about 10) and pays the same for terrain and climbing as a squad in battle;
  cliffs are impassable here too. They walk only over explored ground and stop when someone new comes into sight. A longer way takes
  several days. A step without any discovery can be taken back.

### 4.3 Rule modules

Optional world rules that a story switches on and sets up:

| Module | Effect | In The Great Ebb |
|---|---|---|
| **Terrain cycle** | On a visible calendar, certain hexes change their terrain for a while and then change back | Spring tide floods the lowlands |
| **Neutral spawns** | When the terrain cycle ends, places to find lie on the ground it had changed, some under neutral guards; the next cycle takes them away. Later: neutral armies drawn to the leader | Wrecks after the spring tide, some held by the Drowned |
| **Spreading territory** | A faction's land grows as terrain | Reefgrowth |
| **Mobile city** | A base can move | Wreckwalkers |
| **Relic ritual** | Hold several places, then protect a ritual | Tidal Heart |

The terrain cycle is always announced well in advance, so players can plan with it. It changes all ground up to a height; with time it
can reach higher. While it lasts, movement, battle maps and the days of a way follow the changed ground. Every such morning costs heroes and squads outside
of an own city health (a percentage from the story, never the last point), unless the unit has movement costs of its own for the new ground:
whoever knows how to move there knows how to live there. The calendar stands in the header; tapping it shows on the map how far the change
will reach, and in the last three days the map shows it by itself.

### 4.4 Resources

A story defines 2–5 resources. Each has exactly one main **role**, so none is superfluous:

| Role | Use |
|---|---|
| `money` | Recruiting, trade, diplomacy (required) |
| `build` | Buildings, repairs |
| `upkeep` | Running cost of squads; limits army size and makes its sources worth fighting over |
| `rare` | Magic, top-tier squads |

Every morning brings the income of cities and outposts, minus the upkeep of all squads. If a resource runs out, each squad that needs
it loses 25 % of its full health per day, but never its last point: too large an army is a mistake one can recover from. The screen warns
the day before. Heroes need no upkeep.

**Trade:** whoever has a city buys and sells anything for money, as much as they can pay. Worth: `build` and `upkeep` 10, `rare` 40. A buyer pays 300 % of it, a
seller gets a third; every treaty takes 50 points off, a faction of traders has its own discount (`trade`), 150 % is the least. The AI buys only what is missing for
something it can then pay for.

### 4.5 Cities

Few but important: 1 at the start, typically 3–5 late in the game. One building at a time, one per slot (6–9 slots depending on
the site, so not everything fits everywhere). Three branches: **economy**, **military**, **lore**. Each faction has two unique
buildings. A building is paid at once, stands after some mornings and fills its slot for good. Buildings bring income, offer units,
heal, see further or speed heroes up. **Hiring:** one squad per city and day; it joins the hero in the city, who leads at most six.
Squads can be dismissed anywhere. **Rest:** whoever wakes up in an own city gets back 34 % of their full health.
The buildings also decide which form a squad can evolve into (as in Disciples). **Extensions** (`extends`) grow out of a building, need no slot
and add no militia. Each building can have only one of its extensions: that is how a city decides on one side of the forks at tier 3.

**Taking a city:** entering its hex means attacking whoever defends it: a hero who stands there, and always the **militia**, one squad for each
building that offers units, plus one (its first unit, or the one the building names as its watch); a city without such a building still has that one. It costs nothing, takes no orders, is gone after the battle and stands there again for the next one. So nobody loses a
city to a single scout, and leaving it is still a risk. The winner gets the city with all its buildings and can hire what they offer; what was under construction is lost,
and nobody hires on the day of the battle.

### 4.6 Diplomacy

Kept small: war, truce, peace, alliance; plus tribute, trade and passage. Every rival has a visible attitude **with
reasons** ("you hold our water source: −20"). Rivals grow wary of the leader. No sudden betrayal: a broken treaty is announced
one day ahead.

So far: **war, truce, peace**. An offer waits for the turn of the other one; no answer is a refusal. A truce lasts 10 days, a peace stays. With a
treaty nobody attacks, enters a city of the other or takes a place from them. Whoever ends one early says so on that day, it holds until its end, and the
other one thinks 40 points less of them, which fades by 2 a day. The AI decides by the attitude that people can read: a truce from 0, a peace from 20, and it
ends a peace at −20. Base −10 (only one can win); land near their cities, a city taken from them, being far ahead, a weak army and a broken
treaty count against, a strong army in sight, a common enemy and each day of a kept treaty count for it. It judges only by what it knows. Without a
city, or against somebody without one, it does not make peace.

**Tribute:** money given to a rival is theirs at once and improves their attitude by 1 for each 10, by 30 at most; 2 points fade each day. The AI pays none so
far. **Alliance** waits for a map with at least three factions: with two, it would only mean that the game never ends.

**Surrender** is a third kind of offer. Whoever accepts it gets all cities and outposts of the other one, who is out. The AI offers it from day 20 on, every
fourth day, to somebody who holds twice as much land (a city counts as 4 outposts) and has an army twice as strong in its sight; it always accepts one. A refusal has no
consequences. People see on the rivals page what it takes; they have no button of their own for it.

### 4.7 Ways to win and lose

Catalogue; a story picks from it, names the conditions and can set mission goals of its own in a campaign:

- **Domination:** all rivals destroyed or subjugated.
- **Ritual:** whoever holds enough of certain outposts on a morning begins it, and wins after a number of days (great-ebb: 3 of 5, 8 days). It needs no command. Everyone
  hears of it, sees the days and learns where its places are. Whoever holds too few on a later morning begins anew. For an AI it is a reason to end any treaty.
- **Alliance:** all surviving factions allied and a common enemy defeated.
- **Loss** (always): no city for 5 days; everyone hears of it and sees the days. As long as a hero lives, a city can be retaken. Whoever has neither a city nor a hero on
  the map is out at once. The heroes of a fallen faction vanish, its outposts belong to nobody.

### 4.8 Several players

Each faction is played by a person or by the AI, in any mix. Two ways to play together: **hot seat** (one device, in turn) and
**LAN** (one player's computer is the host, everyone plays on their own device).

- **Same rules for all.** Economy bonuses from the difficulty level go only to AI factions.
- **Turns stay one after another**, in the LAN too. While waiting, you can look at your own cities, heroes and map.
- **Hot seat:** before each turn a screen says whose turn it is and hides the map. Then you see what happened since your last turn, as
  far as your scouts could see it.
- **Time limit:** none, or 2, 5 or 10 minutes for each turn of a person on the map. It stands still in battles, while others play and
  while figures walk. When it is up, the AI ends the turn: it builds, hires and moves on, but begins no battle, sends no squad away and
  leaves treaties alone.
- **Battle between two people:** both play it themselves, in hot seat on the same screen. Quick battle only if both agree. Anyone not
  involved does not see the battle unless they have scouts nearby.
- **Diplomacy:** offers wait until the other person's turn. Attitude exists only for AI factions; the rule that breaking a treaty is announced
  one day ahead applies to people too.
- **Undo** ends with the turn. Going back to an earlier day is only possible for the whole table: in the LAN, the host loads the save.
- **Someone leaves or is missing:** the AI takes over the faction and can hand it back.

## 5. Heroes and squads

- **Heroes** lead up to **6 squads**, fight on the board themselves and learn on level-up: always a choice of 2
  skills, no random junk. Three paths per faction (war, magic, world). At most 4 heroes per faction.
- **Another hero** is hired in a city whose hex is free, for the price in the story (`cost`), comes without squads and sets out the next day.
  Each hero of a story exists once: whoever is routed comes back and cannot be hired again. Heroes on neighbouring hexes hand squads over, with
  wounds and experience, as often as they like.
- **Squads** are individuals, not stacks of 500: one health bar, experience, a name. They evolve in 3 tiers, with a
  fork at tier 3. You get attached to them, small numbers stay readable, and doubling the stack is no longer the best plan.
- **Experience:** whoever still stands at the end of a battle, won or not, gets the full health of every routed enemy squad as experience.
- **Levels of a hero:** from level n to the next it takes 50 × n. Each level brings one of two skills, never by chance: every path offers its next
  step, and each time another path is left out. The choice can wait. Skills give shields at the start of a battle, spell power, healing, movement,
  sight, income, or let squads learn faster; the values come from the story. Nothing changes attack or armour, so the numbers on a unit stay true.
- **Evolution:** with enough experience a squad can become the next form, in a city that has that form to hire, for the difference in price.
  Wounds stay, experience starts again at 0. That makes a veteran worth more than a new squad: cheaper, and it takes up no hire of the day.
- A squad at zero health is **routed**, not dead: with a won battle it returns with 1 health and a scar until healed in a city.
  With a lost battle, routed squads are gone, but those who retreated in time are safe.
- Wounds stay after a battle, for heroes too. A routed hero is back in an own city after 5 days, together with the squads that got away;
  the scar is not in the game yet. **Heroes against each other:** entering the hex of a rival attacks them. An attacker who loses but still stands
  stays where they came from; a defender who loses but still stands flees and is back in an own city after 2 days, with the squads that got away.

## 6. Battle (tactical level)

- **Board:** 11 × 8 hexes, built from the terrain of the world hex, including height and water. A 2-row setup zone per side.
  So far a story names a ready-made board for each terrain, and the squads line up by themselves: fighters in front, shooters behind.
- **Line-up:** before a battle of a ladder, of the day or a free one against the AI the player sees the board and can move the own squads within the three columns at their edge, or let two change places.
  The enemies already stand, and a tap shows how far each gets. Whoever is happy with the proposal begins at once; one squad alone is not asked. Not for two people at one device: the second would know more.
- **Order:** by initiative, the queue for this and the next round is always visible. **Wait** puts the turn off
  until everyone else has acted, once per round and only before the move. It stays the same turn: poison and reloading count once.
  With equal initiative the sides alternate, the attacker first.
- **A turn:** move and one action (attack, ability, spell, defend). Each squad has 1 normal attack and 1–2 abilities, no more.
  The move comes first: the action ends the turn. It also ends by itself when nothing is left to do after the move; the
  preview says so beforehand. Own squads let each other through, enemies block.
- **A little luck** (on trial, §10): a hit does up to 15 % more or less than the formula, every amount equally likely. The
  spread is rounded: none up to 3 damage, 1 up to 9, 2 up to 16. It applies to attacks, counterattacks and blasts. Everything
  else is exact. The preview shows both ends, and says "possibly" where luck decides whether something happens at all.
  Nobody can know the luck beforehand, the AI and "Suggest" plan with the average.
  Only an attack from a neighbouring hex is answered, so distance is what makes ranged squads worth their price.
  Tension comes from order, position and the opponent's plan.
- **Position counts,** for counterattacks too:
  - **Flanking** +25 %: an attack from a neighbouring hex while another own squad also stands next to the target, but not
    next to the attacker.
  - **High ground** +15 %: the attacker stands higher than the target, at any distance. Whoever has a range of 2 or more also attacks 1 hex further then, abilities do not.
  - **Cover:** terrain such as coral and wrecks weakens attacks from a distance on whoever stands in it, by a percentage from the story.
  - **Zones of control:** entering a hex next to an enemy ends the movement. Leaving one is free.
- **Height:** one level up costs 1 movement point more, down costs nothing extra. Two levels or more in one step are a
  cliff: nobody can walk there, but attacks reach across.
- **Water** is terrain with a high movement cost. A unit can have its own cost for a terrain, so swimmers are fast there.
- **Moving others** is the common language of all factions: pull, push, swap, block. Dangerous terrain gives it
  its weight.
- **Abilities** end the turn, have no cost (some need reloading) and are never answered. Range and values come from the story:
  - **Pull, push:** moves a squad, friend or foe, hex by hex along the line between the two. The board edge, other squads,
    terrain it cannot enter and walls of two levels or more stop it. Zones of control do not.
  - **Fall:** shoved down a cliff, a squad loses 3 health per level, whatever its armour, and the shove ends there.
  - **Change terrain:** one hex, for the rest of the battle, only from the terrains the ability lists. Not possible under a
    squad that could not stand on the new terrain, so no single action takes a squad out.
  - **Shield:** absorbs damage from attacks and falls until used up. Shields do not add up, the stronger one counts.
  - **Heal:** up to full health. Routed squads stay routed.
  - **Poison:** costs health at the start of the squad's next turns, past armour and shield, and can rout it. Poisons do not
    add up: the higher damage and the longer duration count.
  - **Blast:** hits every squad in an area, friend and foe, with its own attack value. Armour, wounds, high ground and
    cover count, flanking does not. The user must stand outside the area, so whoever gets close to it is safe from it.
    It can aim at an empty hex, but must hit at least one enemy.
  - **Barrier:** keeps the other side out of a few hexes until the end of a given round. They lie in an arc around the user: the
    target and its neighbours to both sides. Own squads pass and may stand there, attacks reach across, shoves of the enemy stop there.
    Never on a hex where an enemy stands, so nobody is walled in on the spot. A new barrier replaces an old one on the same hex.
  - **Trap:** lies on a free hex until an enemy comes onto it. That costs them health, past the armour but not past a shield, and they are held there: nobody walks across
    the trap of an enemy, and a shove ends in it. Then it is gone. Both sides see all traps, the own side passes. So a trap bars a way, and it is a place to shove somebody to.
  - **Reloading:** a unit's ability can pause for a number of its own turns after each use. It reloads by itself; moving,
    attacking and the other ability stay possible.
- **Ground that hurts** (`harm`): costs health, past the armour but not past a shield. It counts for whoever comes to rest there: shoved onto it, at once; and at the
  end of a turn on it, each time. Passing through is free, also when shoved across. Whoever waits is not done yet. The preview warns before a move and as long as the
  active squad stands on it. So shoving is worth something in more places, and a good place can have its price.
- **Slippery ground:** whoever is shoved or pulled and would come to rest there slides on, until there is other ground or something in the way, over the edge of a chasm if there is one
  (`slippery`). Barrels roll on in the same way. Walking over it is nothing special.
- **Ground that heals** (`mends`): whoever ends a turn on it hurt gets health back, up to the full amount. That uses the hex up: it turns into ordinary ground. So a spring is
  worth a race, but it cannot keep a battle going forever. Nothing heals where it burns, and passing through or waiting is not enough. The preview says so beforehand.
- **Ground that gives way** (`gives`): holds whoever ends a turn on it or is shoved there once, and turns into something worse, step by step. If a chasm is below the last step, whoever comes to
  rest there is lost. Passing through and waiting do nothing to it. So one can stand there for a moment, and whoever has stood there leaves a trap for both sides. The preview warns before the step that falls.
- **Gates** (`leads`): two hexes that belong together. Whoever stops on one, or is shoved into it, comes out of the other one at once, and the shove ends with that. Passing over does nothing, and while somebody or something
  is at the other end the gate is shut. After a move through a gate the action is still to come. So a gate is a short way into the back of the enemy, a way to send somebody far from their own, and a place to guard.
  Barrels roll over them.
- **Currents** (`flows`): whoever ends a turn in one is taken along, so many hexes in the direction of its arrows, and so is whoever is shoved into one, at once. It is a shove by nobody: it ends at the same things, leads over
  the same edges and crashes into the same posts. One can still attack before it. Walking through does nothing, waiting neither, and each time only one current takes somebody along. Whoever cannot be shoved stays. So a current is
  a fast way for oneself, a blow with a way back, and a shove that goes on by itself. The preview says where it leads.
- **Fire:** a blast can leave the ground it struck burning (`burn`) until the end of a later round. It hurts like ground that hurts, friend and foe; of several only the
  strongest counts. Whoever is caught in a blast has one turn to get out, or stays and pays. Nothing burns in a chasm. A barrel kicked into fire goes off there, but fire that reaches a barrel does not set it off.
- **Chasms:** whoever is shoved into one and cannot stand there is lost, whatever health and shield they have. Nobody walks in by themselves.
- **Obstacles** stand on single hexes. They block the way for both sides and stop shoves, attacks reach across. What else they do is up to the story:
  - **Shelter** (walls): a percentage less damage from attacks at a distance for whoever stands right behind it, seen from the attacker.
  - **Rolling** (barrels): any squad next to it can kick it instead of attacking. It rolls straight away from the squad over flat ground or
    downhill, until its way is over or something is in it. Not without at least one free hex in front of it, if it would go off.
  - **Going off:** when it rolls against a squad or another obstacle, when a shooter aims at it from outside its radius, or when another blast
    reaches it. Hits friend and foe with its own attack value; armour, cover and defending count. In a chain each squad is hit once, by the strongest blast.
    If a chain takes the last squads of both sides, whoever set it off has won.
  - **Breaking** (crates): a blast sweeps it away.
  - **Burning** (`burns`, whatever is made of wood: palisades, crates, spiked posts): as soon as fire reaches its hex it burns down, and that hex and all around it are on fire for a while, which lights more wood beside it. So cover can be burnt away, and nobody is safe right behind it.
  - **Crashing** (`crash`, spiked posts): whoever is shoved or pulled against it loses health, past the armour but not past a shield, also from right beside it, without moving at all. It stays. So the line of a shove
    matters, not only its end, and a place beside such a post is as bad as one beside a chasm.
  - **Levers:** any squad next to one can pull it instead of attacking. Two kinds of ground swap all over the board, for friend and foe. Whoever stands where it gets dangerous
    is hurt at once, and again if they are still there at the end of their turn. The lever breaks off with it: it is about the right moment, not about pulling it to and fro.
  - **Chests** (`loot`): any squad next to one can open it instead of attacking. What was inside counts for its side, and the chest is gone. A ladder can put some in the middle of the board (`treasure`):
    whoever wins the battle takes it home, after a defeat it is lost. So a blow less now is worth something later, and enemies who open one take it away. In battles where nothing can be won there are none, and laws that only bring chests are not on offer.
  - **Captives** (`captive`): any squad next to one can free it instead of attacking. A unit of its own faction then stands there, with a part of its health, and fights for its side from the next round on. The enemy could have freed one of theirs in the
    same place: so it counts twice who is there first.
  - **Engines** (`fires`): any squad next to one can fire it instead of attacking. The bolt flies straight away from them, over chasms, until its reach ends or an obstacle or higher ground is in the way, and hits everybody in that line, friend and foe. Kegs in
    its way go off. So where one stands is how one aims, and the enemy can turn it round by coming from the other side. Each has two bolts, and both sides see how many are left. It cannot be fired at nothing.
- **Orders** (`orders` of a faction): each side brings one along and can give it once in a battle, in the turn of any own squad and without using that up. It touches everybody it fits at once, and each faction has its own ones to choose from: a shield for whoever stands beside
  an own squad, cover for everybody until their next turn, a push for all enemies beside an own squad, health for all who are hurt, all abilities ready again, a blow against all enemies beside an own squad, poison for all enemies who are hurt, fire below all enemies. So each has a moment to wait for or to bring about, and the
  other side can spoil it. The preview shows whom it would touch, and an order that would do nothing cannot be given. A turn still ends by itself if nothing but the order is left to do. Both sides see whether the other still has theirs.
- **Magic:** heroes have spell power (named by the story), 1–2 spells per battle that matter instead of ten small ones.
  - A spell is an effect from the list above with stronger values. It takes the action of the hero and ends the turn.
  - It costs spell power. That lasts for the whole battle and does not come back during it.
  - A hero has 1–2 spells and fights like a squad otherwise. If the hero is routed, the spells are gone, but the battle goes on.
- **The circle** (`circle` of a board): the hexes around the middle bring a point for each round to the side that has more squads in it when the round ends. With enough points the battle is
  won, whoever still stands; routing everybody wins as well. Squads count and not their health, so shoving somebody out is worth as much as routing them, and slow armies have to start early.
  The board is always free there. The score is always in sight. The AI does not give up while it holds the circle or leads by points.
  Instead of one there can be three smaller ones (`apart`), in a line between the two sides: each belongs to whoever has more squads in it, and the point goes to whoever holds more of them. So the
  question is how to share out an army, and one squad in the right place outweighs a crowd in the wrong one.
- **Captains** (`captains` of a board, `core/battle/captain.ts`): each side has one, and the battle is over as soon as one of them falls, whoever still stands. It is the strongest squad, with more shield than usual; before the
  first turn the player can appoint somebody else, and the shield goes along. A crown marks both, and their health is always in sight. The AI guards its own and goes for the other, and does not give up while one blow can decide it.
- **Stones from the sky** (`strikes` of a board or a law, `core/battle/strikes.ts`): when a round ends, stones fall on some hexes, hurt whoever stands there and leave other ground. The hexes are marked a round before, so
  that everybody can leave, or shove somebody in. What falls later is drawn when the battle begins, and neither the player nor the AI can see it.
- **Ground that changes by itself** (`rhythm` of a board, `core/battle/rhythm.ts`): after every so many rounds two kinds of ground change places everywhere, as if somebody had pulled a lever. Whoever stands where it hurts
  then pays at once. The hexes that get dangerous are marked in the round before, and a tap on such a hex says what it will be next and when.
- **Ground that spreads** (`spreads` of a terrain, `core/battle/spreading.ts`): after every so many rounds it grows onto all hexes of one kind of ground beside it, and hurts whoever stands there at once. The hexes glow in the round before. Where something stands or
  burns it does not grow. Undergrowth (`burns`) turns into other ground as soon as fire reaches any part of it, all that hangs together at once, and everything around it burns: so a keg opens a way, or catches whoever stands beside it.
- **Gusts** (`wind` of a board or a law, `core/battle/wind.ts`): after every so many rounds the wind moves everybody some hexes, over ice, into chasms and against stakes, just like a shove. In the round before, arrows on the ground
  show which way, and the hexes from which it goes wrong are marked. Whoever defends holds their ground, and so does whoever has an obstacle right behind them on the side the wind comes from. Each gust is followed by one the other way.
- **Mist** (`mist` of a board or a law, `core/battle/mist.ts`): the air is clear for some rounds, then mist lies there for as many, and so on. While it does, attacks, abilities and spells reach only as far as everybody can see, also from high ground. It is
  announced a round before, and blasts still reach as far around their middle as always.
- **Reserves** (`reserves` of a board, `core/battle/reserves.ts`): the fastest of each side, one of so many, are missing at first. When their round begins they come onto the board in the middle of a long edge, one side at each, and
  can act at once. Who and where is said and marked from the line-up on. Whoever stands in the door only sends them a hex further. A side that has nobody else left calls them early, so nobody loses while help is on the way.
- **The edge closes in** (`closing` of a ladder): from a given round on the outermost ring of the board turns into ground that hurts, with each further round the next one, up to the middle. The
  round before, the ring is marked and the card says so. It changes when a round begins and hurts at the end of a turn, so everybody has one turn to leave. In the end there is no safe place: a middle
  that stays only moves a long battle there.
- **Goals other than wiping out**, not built yet: break through, save someone, hold out until a given round.
- **Ask the ground:** a tap on a free hex tells its height, what a step costs, cover, harm, and what will happen there soon.
- **Target:** 5–8 rounds, 3–8 minutes.
- **Automatic:** during a battle anyone can hand their side to the AI and take it back at any time. It plays at the battle
  level of the game, as well as the opponent does: convenient, but not better than thinking for yourself.
- **Quick battle:** the same AI plays both sides, on Breeze. Before every battle on the world map a page shows both armies and a forecast: the AI plays
  the battle five times with other luck and says how many it has won and how much health was left. Whoever dislikes that plays it themselves.
  The result of a quick battle counts.
- **Defend:** whoever ends the turn without having moved or acted takes 25 % less from hits until its next turn begins.
- **Retreat** is possible from round 2, instead of a move. The battle is lost, but only the slowest squad pays: with half of the
  health it has left. The AI leaves once it has no more than a third of the strength of the other side (health × attack), which
  almost never turns. That spares everyone the hunt for the last squads. It never gives up for a person on "Automatic".
  Whoever gives up raises a white flag, and their squads keep it up until the battle is closed.

Formula (integers only): `damage = max(1, attack − armour) × modifiers`, modifiers added together as percentages.
A squad below half health deals 25 % less. Rounded down once at the end, at least 1.

**Ladder (arena):** a story can offer battles without a world map (`ladders`). The player picks a faction and begins with one squad. Victories fill
a purse, and before each battle it pays for new squads, up to a limit, or lets experienced ones rise to the next rank: somebody new, or somebody better? Whoever is
still standing after a victory gains experience; with enough of it a squad can rise and gets better values, a richer look and one of two talents. Before a battle the
player can ask for harder enemies, of whom some are a rank higher, and earns more. After a defeat everyone recovers, learns a little, earns a little, and the
same enemies can be tried again: nobody gets stuck, and nobody has to start over. The enemies are the other factions in turn.
Victories also count across all games and unlock further units, step by step. They are no stronger than the best of the others, but ask for another way to
fight: what is unlocked is choice, not an advantage. Outlines in the camp show that more is to come, and when.
After the last battle the same army can go on (`division`): a few more battles, again and again, against enemies who get stronger each time without an end. Whoever is on
the highest rank goes on learning there, and experience and money buy levels (`levels`): each brings a little more shield at the beginning of every battle, up to a limit.
So an army grows and still loses one day; what counts is how far it gets.
A squad can be let go for a part of what it has cost (`refund`), except the last one: it makes room for somebody else, and it always costs something.
Two experienced squads of different roles can become one strong one (`merge`): that frees a place, and the player gives up two ways to fight for one that takes a lot.
Squads have names (`names`) and remember their deeds: battles, damage, routed enemies and beaten leaders (`core/ladderDeeds.ts`). After each battle the camp names the best one. That changes nothing
in a battle; it is the reason to miss somebody.
**The camp** (`src/ui/ladder/campScreen.ts`) has a menu with a page each for the next battle, the army, whoever can join, the equipment and everything else; marks say where the purse is enough for something.
Each squad has a page of its own with the tree of its talents, also those that are still to come. Every decision there can be taken back until the next battle begins: whoever has seen the board has decided.
**Badges** (`badges`, `core/ladderBadges.ts`): goals within one battle, such as three enemies in chasms or a victory without a loss. Each comes once for the device and brings nothing else: they
show what is possible, and nobody has to have them. Only battles of the ladder count.
**Laws** (`laws`, `lawOf()` in `core/ladderBattle.ts`): in every division something is different in all battles, for both sides alike: more of one kind of ground or things, more shield for everybody, one
more order for each side, less health or no abilities to begin with, wind, riders who come later, or an edge that closes in earlier. All laws come before one comes again. So the endless part asks for another army each time, and not only for a stronger one. A free battle can have a law too.
**Choosing an order** (`orders`, `core/ladderOrders.ts`): at first everybody has the first order of their faction, from a later battle on the player picks one before each battle, and the enemies come with any of theirs.
The camp says which, so both can be thought about together. In free battles and in the onslaught there is a choice at once.
**A different battle each time** (`core/ladderWays.ts`, `core/ladderChance.ts`): the place of a battle is one of several (`others`), the enemies can come with a plan (`doctrines`: many of one kind, named in the camp, some with things of their own on the board for both sides, some with more but weaker ones or with fewer but stronger ones, `trade`), and a law can hold
in a single battle (`twists`). All of it follows from the seed of the game, so looking again changes nothing, and the camp says it beforehand: a surprise one can prepare for.
**Two ways** (`ways`, `core/ladderWays.ts`): the next battle can offer a second place with another faction, as many enemies and the same reward. It asks what the own army is good at, and whoever
is stuck at one place tries the other. The choice is open again after each battle, and never where a boss is waiting.
**Wagers** (`wagers`, `core/ladderWager.ts`): before a battle the player can stake a little on doing more than winning, with the same goals as the badges. Only what this very board and these
enemies allow is on offer, one wager for each battle, and it counts after a defeat too. So the same battle can be fought in another way, and whoever wants none of it just wins.
A ladder can also offer **free battles** (`free`, `core/ladderFree.ts`): any faction against any other at any of its places, with the same roles on both sides, against the AI or for two
people on one device. Everything is unlocked there and nothing can be won, so it never stands in for the ladder: it is for trying things out and for playing together.
One size can be an **army of the own** (`custom`, `core/ladderCustom.ts`): the player picks squads and ranks for a budget, and the enemies come with the same roles or with an army drawn for the same budget.

The **onslaught** (`onslaught`, `core/ladderOnslaught.ts`, `core/battle/waves.ts`) is one battle with such an army against wave after wave, each worth more than the last, and the question is how far
it gets. When nobody of a wave is left the next one stands at its edge, and after some rounds it comes in any case, so nobody can hide behind a last enemy. Whoever has cleared the field gets some health back and can give the
order again. Those who have just come act from the next round on. The device keeps the best result of each faction.
**Boons** (`boons`, `core/battle/boons.ts`): whoever has cleared the field also picks one of several, drawn before the battle: a shield or health for everybody, the strongest who has fallen, one
more order, or something to carry for the squad whose turn it is. Taking one costs no turn. What is on offer stays until the next field is cleared, so it can wait for the right squad. Mend or become
stronger is the question, and a wave that comes by itself brings nothing: another reason to be quick.

A **puzzle** (`puzzle` on a battle, `deadline` in its state, `src/puzzles.ts`) is a drawn battle to be won in the first round: each own squad has one turn, the enemies only strike back, some of them
are hurt already, and there is no luck. So it is about seeing what the ground can do and in which order, and everything can be taken back up to the beginning. The AI gives no advice there. All puzzles are open from
the start, and the device remembers which are solved. A program tries every way (`npm run puzzles`): each can be solved, and none without a turn of every squad.

From the free battles also comes the **battle of the day** (`core/ladderDaily.ts`): the date is the seed, so it is the same for everybody without any server. The best result of the day counts, and a
text with it can be passed on. The game itself sends nothing.

A free battle against the AI can be **passed on as a challenge** (`core/ladderChallenge.ts`): the address holds everything that makes it the same battle, luck included, and the result to beat. Whoever opens it
plays it as often as they like, sees who was better and can send their own result back. What a version does not know is refused instead of replaced, and if it draws the battle in another way it says so.

A few battles are led by a boss (`boss`, `bosses`): one figure as strong as three, with two abilities and fewer others around it. Nobody can shove it (`steady`), so no chasm
ends the battle early, and below half health it does more damage instead of less (`fury`): the end of such a battle is the hardest part. With the blow that takes it below half, the ground around it changes or burns as well
(`upheaval`): friend and foe on it are hurt at once, the boss is not. Whoever knows that stands elsewhere by then, or strikes from afar. If it heals and falls below half again, it happens again. The camp shows everything it can do.
The purse also pays for equipment (`items`, `gear`): one piece of each kind, one at most for each squad, handed out anew before every battle. It changes the values of whoever
carries it, some for better and for worse, so it is a question of who, not of how much. A piece can also bring an ability. Pieces can cost something that only bosses bring.
The board of a battle can be drawn anew each time (`boards`): the same for both sides when turned half around, never with only one way across.

## 7. Challenging, not frustrating

| Source of frustration | Our answer |
|---|---|
| "Unlucky!" | Every attack hits; luck is small and the preview shows both ends |
| Attack out of nowhere | Scout reports with direction and rough strength; every rival army must cross visible regions |
| One mistake ruins 3 hours | Autosave each turn, **go back up to 10 turns**; routed instead of dead; heroes return |
| What can that squad do to me? | Health, damage and armour stand on the token, a bow with the range marks whoever strikes from a distance; bigger figures take more, bigger weapons deal more; a tap shows where it can go and strike in its next turn, enemies too |
| No idea what a good move is | "Suggest" shows the turn the strongest AI would play, with the same preview |
| Slip of the finger | Every command takes two taps, or carrying the figure, with a preview before it counts; carried back to its place it stays; undo a move as long as the squad can still act |
| The AI cheats | It sees and pays the same as you. If a difficulty level gives bonuses, the menu lists them |
| Long won, still 2 hours to go | Rivals offer surrender once you clearly dominate; the story can set an end, as the tide does in The Great Ebb |
| Tedious routine | Quick battle, build queues, "next hero who can move" button |
| No idea why I lost | Battle report: three turning points and what else was possible |

**Difficulty is set separately for the world map and for battles**, in any mix: someone who likes planning an empire but not
fighting takes Storm for the world and Calm water for battles. Both use the same four levels; a story may rename them.

| Level | World map: AI | World map: economy | Battle: AI | For whom |
|---|---|---|---|---|
| Calm water (*Flaute*) | makes mistakes, attacks only when far stronger | AI −20 % | looks only at its own move, makes mistakes | Story, first game |
| Breeze (*Brise*) | solid, defends well | equal | solid, checks your strongest reply | Default for both |
| Storm (*Sturm*) | looks further ahead, exploits terrain cycles | equal | looks further ahead, uses terrain and combinations | Experienced players |
| Hurricane (*Orkan*) | like Storm, attacks rivals earliest; coordinates allies once there are alliances | AI +20 % | like Storm, searches deepest, no mistakes | Who has beaten Storm |

- **Battles never get bonuses on health or damage.** Units have the same values at every level, so the preview stays true and what you
  have learned stays true.
- **The battle level applies only when a person fights against the AI.** Quick battles and battles between AI factions always run on Breeze for
  both sides. Otherwise the battle level would shift the balance on the world map.

Yardstick: on Breeze, a player who has done the tutorial should win around every second game, and nearly every one with the
help of going back.

## 8. Feature list by priority

- **Must (first complete game):** story packs, world map with fog, terrain cycle, 2 factions, cities, heroes, tactical battle, strategic AI,
  domination victory, saving, offline, German + English.
- **Should (1.0):** hot seat, LAN play, 4 factions in the first story, a small second story, diplomacy, ritual victory, difficulty levels, tutorial, map generator, first campaign act,
  sound, keyboard and touch, battle report.
- **Could:** more stories and campaigns, loading stories by others from a file, alliance victory, scenario editor, daily puzzle battle (offline from the date),
  chronicle of your game as a map you can export.
- **Won't:** multiplayer over the internet, accounts, purchases, ads, real-time elements, 3D.

## 9. Look and sound

- **Every story has its own look** and describes it in its document. Layout and controls stay the same, so nobody has to
  relearn the game.
- Requirements for every story: silhouettes legible at 48 px, contrast to WCAG AA, faction recognizable by crest and shape as well as colour.
- Artwork is missing? The engine shows a neutral token with a symbol. A story is playable before its art is finished.
- Only our own, CC0 or CC BY material, with credits.

## 10. Open design questions

Decide by playing, not by debating. Phase in brackets.

1. Is combat still exciting after 20 battles? (2) On trial since 2026-12-23: 15 % luck on damage (§6). Too much or too little:
   change `LUCK` in `core/battle/luck.ts`. Fallback: small, visible events on the board.
2. Is 11 × 8 usable on a phone in landscape? **Yes** (maintainer, 2026-12-23).
3. Does the terrain cycle (Ebb: the flood) feel like an opportunity or a nuisance? (3) Knobs: interval, warning time, wrecks afterwards.
4. Is a rival's turn interesting to watch? The maintainer finds it interesting and important (2026-12-23), so showing it well is
   part of Phase 4, and skipping stays possible. To check then: do people always skip it?
5. With several people, is waiting for the others bearable? (5) Decided: a time limit that can be
   set, or none, and battles can be fought automatically (§6). Further knob: smaller maps.
