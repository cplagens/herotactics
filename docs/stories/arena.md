# The Arena (*Die Arena*)

Nothing but battles. A tournament of twelve, from one against one to ten against nine. No world map, no cities: this story exists to make the battle itself
rich, and to try new rules quickly. Pack: `stories/arena/`. All names and ideas are our own.

## 1. The tournament

`arenas.ts`. Before each battle the player spends gems on new fighters (10 at most) or lets experienced ones rise. The first is always the fighter; shooter
and guard can be recruited from battle 2 on, the caster from 4, the champion from 6. The other five factions are the enemies in turn, in an order that differs
from game to game.

| Gems | |
|---|---|
| At the beginning | 3 |
| Victory | 4 in the first battle, rising to 13 |
| Defeat | 2 |
| Seals (§9) | 1 in battle 6, 2 in battle 12 and at the end of each league |
| "Against the odds" | Half as much again. 40 % of the enemies come a rank higher, so there is no such choice before battle 3 |
| Recruit | Fighter, shooter, guard 3 · caster, skirmisher, specialist 4 · champion, far shooter 5 · colossus 6 |
| Rise | To the second rank 4, to the third 8 |
| Equipment (§7) | 2 or 3 |
| Let go | Half of everything paid for the fighter comes back, levels included. The last fighter stays |

**Experience:** 45 for whoever is still standing after a victory, 20 for everyone after a defeat; the second rank needs 90, the third 150 more. What somebody
learns while waiting to rise counts for the next rank.

**Goal for the difficulty:** with two equally good players on both sides, half to three quarters of the battles are won (`npm run ladder -- --player normal`).

Measured on 2026-12-25 after gems were introduced, strong AI against normal, 12 to 24 battles each: 42 to 89 % won per battle, 74 % over all (before: 69 %).
Battles 7, 9 and 12 with always the same choice, about 50 battles each: first talents 59 %, might 65 %, haste 66 %, which is no difference at this number.
Always "against the odds": 27 of 36.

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

**After the twelfth battle** the team goes on into the leagues (§6).

**Laws of the leagues** (`laws` in `arenas.ts`): frost (more ice), powder days (more kegs), iron skin (8 shield for everybody), closing in (lava from round 7 on), thorns (more spikes), wells (more
springs), rot (planks that hold once), flood (currents), gold rush (one or two more pairs of chests), war cries (two orders for each side), falling stars (stones from the sky, §2). To try out in free battles; the battle of the day has one on most days. Measured on 2026-12-26, league 1, battles 1, 3, 4 and 5, both sides "normal", 48
battles: 35 won, about as many as without laws. The last three on the same day, battles 1, 3 and 5, 18 battles each (`--law`): flood 12 won, 20 times somebody is carried along in each; gold rush 13, 4.7 chests
opened instead of 2; war cries 11 of 15, 3.7 orders given.
Since 0.33.0 also weariness (everybody begins with a quarter less health), hush (no abilities in the first two turns) and palisades (more walls and spiked posts). Measured on 2026-12-26, league 1, battles 3 and 5, both sides "normal":
weariness 10 of 21 won, hush 14 of 22, palisades 8 of 10 after 8 rounds, 2.5 times somebody is shoved against a post. With up to two walls and two posts for each side these battles took 12 rounds, which was too long.
Since 0.34.0 also gale (after every third round a gust of one hex), late riders (the fastest of every four comes in round 3) and hill country (more hills). Measured on 2026-12-26, league 1, battles 3 and 5, both sides "normal":
gale 11 of 19 won, late riders 4 of 7, hill country 11 of 24.
Since 0.35.0 fog (mist as on the misty moor), prisoners (two cages, as in the dungeons) and machinery (grates everywhere, a lever for each army). Measured on 2026-12-26, league 1, battles 3 and 5, both sides "normal":
fog 15 of 24 won, prisoners 14 of 21, machinery 13 of 21, where 0.8 levers are pulled.
Since 0.36.0 siege (a ballista for each army), crowned heads (captains with 36 more shield, not where there are circles or reserves) and drumbeat (grates and spikes that change places after every second round). Measured on 2026-12-26, league 1, battles 3 and 5, both sides "normal":
siege 20 of 24 won, crowned heads 14 of 24 after 4 to 8 rounds, drumbeat 18 of 24.

**Never the same tournament twice.** The maintainer asked on 2026-12-26 that battles do not become the same from some point on. Four things are drawn for each game, each league and each battle:
- **Places** (`others` of a step): from battle 3 on and in the leagues each battle has two to five places it can be fought at. Measured on 2026-12-26, battles 3, 4, 5, 7, 9 and 11, both sides "normal": 27 of 36 won.
- **Plans of the enemies** (`doctrines`): from battle 5 on in 60 of 100 battles, never against leaders: volley (shooters), phalanx (guards), hunt (fast ones), coven (casters), giants, and since 0.33.0 storm (hard fighters), sappers (they bring kegs) and fortress (shooters who bring walls),
  since 0.34.0 trappers (they bring spikes), swarm (a quarter comes a rank lower, and as many beginners with them) and old guard (a quarter stays at home, and twice as many come a rank higher). Measured on 2026-12-26, battles 7, 9 and 10, both sides "normal":
  swarm 8 of 18 won, old guard 26 of 36; trappers, battles 8 and 9, 6 of 9. Since 0.35.0 lookout (shooters who bring hills), raiders (fast ones who bring two chests) and jailers (guards and casters who bring two cages): battles 7, 9 and 10,
  lookout 20 of 31 won, raiders 17 of 24, battles 7 and 9, jailers 17 of 22. The camp names the plan beforehand,
  Since 0.36.0 besiegers (shooters and guards who bring two ballistas), thornkeepers (casters and guards behind brambles) and mirror image (the roles of the player's own army): battles 7, 9 and 10, besiegers 9 of 18 won, thornkeepers 13 of 18, mirror image 10 of 18.
  so that an army can be made ready for it.
- **A law for one battle** (`twists`): from battle 4 on in 35 of 100 battles, one of the laws of the leagues. Plans and laws together, battles 5, 7, 9, 10 and 11, both sides "normal": 17 of 30 won.
- **Another way to win**: circles, altars, and captains (§2).

**Two ways** (`ways` in `arenas.ts`): from battle 5 on and in every league, except against leaders. Measured on 2026-12-26, battles 5, 7, 8, 9 and 11, both sides "normal", 60 battles each: 33 won
on the usual way and 33 on the other (`npm run ladder -- --way`).

**Wagers** (`wagers` in `arenas.ts`): from battle 3 on, two of eight are on offer, for a stake of 1 gem. Measured on 2026-12-26, battles 3, 5, 7, 9 and 11, both sides "normal", nobody aiming at
them, 60 battles (`npm run ladder -- --wagers`): an enemy in a chasm 12 of 24, two 4 of 24, a lever that hurts 9 of 24, an enemy routed by the ground 9 of 24, three beaten by one fighter 21 of
60, two in one blast 7, by round 6 6, no loss 4. The prizes (2 to 7 gems) follow that, so that by chance a wager brings about as much as it costs, and more for whoever goes for it.

**Treasure** (`treasure` in `arenas.ts`): from battle 3 on, two chests with 2 gems each lie in the middle in half of the battles, for whoever wins. Measured on 2026-12-26, battles 3, 5, 7 and 9, both sides "normal",
48 battles: about one of the two is opened, 29 won.

**Orders** (`factions/orders.ts`): from battle 2 on, in the leagues, in free battles and in the battle of the day, once for each side.

| Faction | First order | Its moment | Second order, to choose from battle 4 on | Its moment |
|---|---|---|---|---|
| Humans | Shield wall: shield 8 for whoever stands beside another own fighter | A line that stands together, before the enemy strikes | Prayer: 6 health for everybody who is hurt | After the first blows |
| Orcs | Bloodlust: 6 damage to every enemy beside an orc | In the middle of the crowd | War cry: every enemy beside an orc is pushed one hex away | They stand beside a chasm or a spiked post |
| Dark elves | Serpent's bite: every enemy who is hurt is poisoned, 3 for 2 turns | After the first round of blows | Veil of night: everybody defends until their next turn | When the enemy is about to strike |
| Demons | Hellfire: the ground burns below every enemy, 6 at the end of a turn | When they cannot leave, or want to stay | Ember pact: all abilities are ready | After blasts and pulls |
| Dwarves | Reload: all abilities are ready | After the bombs | Hammer blow: as the war cry | To get room for bombs |
| Necromancers | Bones, rise: 7 health for everybody who is hurt | When many are hurt and nobody has fallen yet | Plague wind: as the serpent's bite | After the first round of blows |

Measured on 2026-12-26, battles 4, 5 and 7, both sides "normal", 54 battles each: 33 won with the first order, 37 with the second (`npm run ladder -- --order 1`).

Measured on 2026-12-26, battles 3, 5, 6, 7 and 9, both sides "normal", 120 battles: both sides give theirs in nearly every battle, 85 won. The dwarves win least, 21 of 40, as many as before with the same seeds.

**Badges** (`badges` in `arenas.ts`): 13, from the first enemy in a chasm to the victory in league 1. Measured on 2026-12-26, strong AI against normal, which does not aim at them, battles 3 to 12, 42 battles:
an enemy in a chasm 8, two hurt by a lever 2, four beaten by one fighter 2, no loss 1; three in chasms, three in one blast or a quick victory (then by round 5, now 6) never. So most have to be planned.

**Practice** (`lessons.ts`): eighteen small battles on boards of their own that never change, against the easiest AI: kick a keg, push into a chasm, over the ice, pull the lever, shoot from a hill, hook through spikes; since 0.34.0 also against a spiked post, into a current, through a gate, and after the captain; since 0.35.0 in the wind, on spikes that rise in turn, with a captive, and with fire against a wooden fence; since 0.36.0 with a ballista against a whole row, with fire against a hedge that grows, against shooters in the mist, and over boards that hold once. Measured with
`npm run lessons`, 20 battles each: a strong learner wins 19 or 20, a weak one 10 (keg) to 20 (hook), and the four of 0.34.0 15 to 19. The four of 0.35.0 (2026-12-26), strong and weak learner: wind and spikes 17 to 20, captive 16 and 11 (strong one without the cage: 1), fence 17 and 15. The four of 0.36.0 (2026-12-26), strong and weak learner: ballista 20 and 17, hedge 20 and 19, mist 16 and 10, boards 16 and 10. They bring no victories, gems or badges.

**Free battle** (`free` in `arenas.ts`): from the camp and the choice of a faction. Skirmish (three each, first rank), fray (six, second rank), with the leaders (four and the
leader of each faction, the only way to lead one oneself), great battle (nine, four of them of the third rank) and an army of your own (up to ten for 60 gems, ranks included; the enemies
come with the same roles or as a surprise for the same price). Units that are still locked in the tournament can be tried
out here. Against drawn armies, 20 battles each, AI on both sides "normal": ten squads with few ranks win 12, drawn ones 8, three
masters with four beginners 3. So numbers are worth more than ranks, as in the tournament itself; drawn armies have at least seven squads for that reason.

**Puzzles** (`puzzles.ts`): twelve positions on five small grounds, two or three fighters each, from easy to hard, and since 0.31.0 six more with a river and rotten planks, and since 0.34.0 six with two pairs of gates, water under ice and a lever behind a gate, and since 0.36.0 six with ballistas and brambles. Found by a program that plays through everything a round can bring and then gives the enemies just as much health
as that takes away (`npm run puzzles -- --find <map> --with squadFell`), chosen by hand. 2 to 53 ways to win, at most 11 % of the first turns are right (the second six: 3 to 215 ways, at most 8 %; the third: 7 to 32, at most 9 %; the fourth: 3 to 25, at most 7 %). A test proves on every check that all can still be
solved: whoever changes a unit or a rule finds out there, and adapts the puzzle.

**Onslaught** (`onslaught` in `arenas.ts`): from the same places. Eight waves on one of four large boards (ramparts, springs, heights, columns), the first for 12 gems, each further one for 4 more, the last one with a
leader; every six rounds at the latest; 16 health back for a cleared field. The factions take turns, but all come in the colours of the first. Measured on 2026-12-26 with `npm run onslaught`, the
army one begins with (46 of 60 gems), player "hard", three battles each: humans, orcs 6 to 7, necromancers 5 to 6, dark elves 4 to 7, demons, dwarves 4 to 5. With a leader in wave 4 every army ended there or one later.
After each cleared wave three of nine boons are on offer (`boons` in `arenas.ts`): aegis (shield 12), feast (60 % health), second life (60 %), war horn (one more order), or one of five pieces of equipment.
With them, two battles each: orcs 7 to 8, necromancers 7, humans, dark elves 6 to 7, demons 6, dwarves 4 to 5. Nobody beat the leader of wave 8 yet.

**Battle of the day** (`src/core/ladderDaily.ts`): from the same places. The date draws both factions, the place and the size of a free battle, the enemy is always "normal". Everybody has the same one,
luck included, as often as they like. One star for the victory, two if half of the army still stands, three if it also has half of its health. The device remembers the best result of the day and
how many days in a row were won. "Challenge friends" passes on a text with the result.

**Earlier armies** (`src/core/ladderChronicle.ts`): whoever begins anew finds the army that has gone below the choice of a faction, with how far it got and its three best fighters. Each faction says
how far the player has come with it: that is what to beat next, or a reason to try another one. An army without a victory leaves nothing.

## 2. Boards

Asked for by the maintainer on 2026-12-25: every battle has a new board, fair for both sides. The place of a battle says what can lie there
(`boards` in `arenas.ts`), a seed says where (`src/core/battle/board.ts`). Everything comes in pairs, one turned half way around the middle, and the enemies are
deployed as if they came from the left and then turned: both sides see exactly the same board from their edge. Nothing lies where the armies stand, and
there are always two ways across. After a defeat the board is another one; whoever leaves a battle halfway finds the same again.
Look at some: `npm run ladder -- --boards --faction orcs --steps 5 --games 3`.

| Board | Size | What it teaches |
|---|---|---|
| Practice yard | 9 × 6 | Kick a barrel before the enemy does |
| The brink | 11 × 8 | Push enemies into the chasm; do not stand beside it |
| The frozen lake | 12 × 8 | Whoever is pushed slides over the ice, into a hole or far away from their own |
| Ramparts | 13 × 8 | Walls halve shots; fighters have to go around them |
| The heights | 14 × 8 | Up on the hill one hits harder, but there is room for few |
| The bridges | 14 × 10 | Narrow ways, and everyone wants to push |
| The gates | 14 × 10 | Behind the enemy with one step. And who comes out behind oneself? |
| The healing springs | 14 × 10 | Who comes first, and who needs it most? |
| Powder store | 15 × 10 | One barrel sets off the next |
| The rotten walkways | 15 × 10 | Good ground for one turn only. Who has to stand there twice? |
| The rapids | 15 × 10 | Attack first, and let the water take you where you want to be |
| Field of pillars | 16 × 10 | Long ways, slow ground that gives cover |
| The stone circle | 14 × 10 | Not everybody has to fall: four points for the middle win |
| The three altars | 14 × 10 | Never enough fighters for all three places, but two are enough |
| The starfall | 14 × 10 | The mark on the ground says where not to be when the round ends, and where to shove somebody |
| The throne court | 14 × 10 | Whoever loses their captain has lost: guard one, or hunt the other? |
| The clockwork | 14 × 10 | Spikes rise and sink every two rounds: count along, and shove somebody to where they come next |
| The icy river | 14 × 10 | The water carries somebody onto the ice, and the ice carries on |
| The windy ridge | 14 × 10 | Where will everybody stand after the gust? Behind a wall, or defend and lose the blow |
| The crossroads | 14 × 10 | The fastest come in round 3, between the armies: strike before that, or wait for the own ones? |
| The dungeons | 14 × 10 | One fighter more, or one blow more? And who gets to the second cage first? |
| The misty moor | 14 × 10 | Two rounds in which archers rule, then two in which they do not: when to come close? |
| The arsenal | 14 × 10 | Who stands in a line with whom? And who comes at the ballista from behind? |
| The wild garden | 14 × 10 | Where will there still be a place to stand in four rounds? Who burns the brambles down at the right moment? |
| Coliseum | 17 × 10 | Everything at once |

**Spikes** on the ramparts, in the field of pillars and in the coliseum: 8 health for whoever is pushed in or ends a turn there, as much as a blow. Slow to cross.

**Ice** on the frozen lake (battle 4, and in free battles): a shove that ends on it goes on until the ice ends. Measured on 2026-12-26, battle 4, both sides "normal": 24 of 30 won, 20 of 30
on the brink, where it was fought before.

**Healing springs** (battle 9, and in free battles): eight hexes in the middle, each heals 10 health once for whoever ends a turn there hurt, and then is moss. Measured on
2026-12-26, battle 9, both sides "normal": about seven of the eight are used in each battle. The board is
easier for the player than the bridges were (43 of 48 won, 32 of 48 there), whatever the springs heal, so there is one more enemy: 20 of 30.

**The heights** (battle 7, and in free battles): two hills for each side, one level high (`height` of a feature). High ground gives 15 %, going up costs a step more, kegs do not roll up. Measured on
2026-12-26, battle 7, both sides "normal", 30 battles: 12 won after 8.4 rounds, on the ramparts before 13 after 9.7.
Since 0.35.0 whoever has a range of 2 or more also attacks one hex further from up there, asked for by the maintainer. Measured on 2026-12-26, battles 4, 7 and 9, both sides "normal": 49 of 89 won, without it 61 of 96 with
the same seeds; against an army of shooters (plan "volley"), battles 7 and 9, 19 of 36, without it 14 of 31. So it helps both sides alike and no kind of army more than others.

**The gates** (battle 5, in the leagues as the other way, and in free battles): a pair of moon gates and one of sun gates, each from one half into the other. Measured on 2026-12-26, battle 5, both sides
"normal", 30 battles: 3.5 times somebody passes in each battle, 19 won after 8.2 rounds. The bridges, which were here before, stay in the leagues.

**The rotten walkways** (battle 10, and in free battles): planks hold whoever comes to rest on them once, by themselves or by a shove, and break under the next one. Measured on
2026-12-26, battle 10, both sides "normal", 30 battles each: 16 won in the powder store before. With twice as many planks 8 won, and 7.7 squads fell in each battle, nearly all of them shoved.
With small patches and one enemy less 19 won, and 4.4 fell.

**The rapids** (battle 11, in the leagues as the other way, and in free battles): currents that take whoever stays in them two hexes along, up and down along the middle and forward from each side. Measured on 2026-12-26, battle 11,
both sides "normal", 18 battles: 24 times in each somebody is taken along, 2.7 falls, 11 won after 8.8 rounds. The field of pillars, which was here before, stays in the leagues (4 of 12, 11.6 rounds).

**The stone circle** (battle 8, the second battle of each league, and in free battles): four points win. Measured on 2026-12-26, battle 8, both sides "normal", 30 battles each: with three points
20 won after 4.9 rounds, most of them without a point for the other side; with four 16 won after 6.4 rounds. No battle ended with somebody giving up.
In the circle heads count: in league 1 the player won 18 of 18 with ten against eight, 13 of 18 since there are ten on both sides.

**The three altars** (fourth battle of each league, and in free battles): three circles in a line between the armies, the one in the middle smaller. Whoever holds more of them when a round ends gets a point, four
win. Measured on 2026-12-26, league 1, battle 4, both sides "normal", 18 battles, ten against ten: 9 won after 6.8 rounds, 4.9 points in each, so the other side nearly always gets some too. The bridges, which were
here before, stay in the leagues as the other way.

**The starfall** (in place of others from battle 5 on, in the leagues, and in free battles): stones fall when a round ends, on hexes that are marked a round before, and leave craters. Measured on 2026-12-26,
battles 5, 7, 9 and 10, both sides "normal", 24 battles: 17 won, 7.9 stones and 5.3 squads hurt in each.

**The throne court** (in place of others in battles 5, 8 and 9, in three battles of each league, and in free battles): captains with 36 more shield. Measured on 2026-12-26, battles 5, 7, 8 and 9, both sides "normal": with 12
more shield 8 of 24 won, with 24 more 21 of 48, with 36 more 25 of 48 after 4 to 8 rounds. In battles 5, 8 and 9 alone, where it takes place, 21 of 36; battle 7 is harder there (4 of 12) and has the place only as the other of two ways. The AI never appoints
anybody else, so a person has one more choice than was measured.

**The clockwork** (in place of others in battles 5 and 9, in two battles of each league, and in free battles): after every second round grates become spikes and spikes grates (`rhythm`), and whoever
stands wrong then loses 8 health at once. Measured on 2026-12-26, battles 5, 7 and 9, both sides "normal": 13 of 20 won, the ground changes 3 times in each.

**The icy river** (in place of others in battles 7 and 11, in one battle of each league, and in free battles): currents in the middle with ice beside them, so whoever is carried along slides on. Measured on 2026-12-26,
battles 5, 7, 9 and 11, both sides "normal": 17 of 24 won, 11 times somebody is carried along in each, 1.4 falls.

**The windy ridge** (in place of others in battles 10 and 11, in one battle of each league, and in free battles): after every second round a gust of two hexes, across the way to the enemy. Measured on 2026-12-26, battles 10 and 11,
both sides "normal": 16 of 23 won, 2.8 falls in each. In battles 5 and 9 it was too easy (21 of 22), in battle 7 too hard (0 of 6).

**The crossroads** (in place of others in battles 5, 9 and 10, in two battles of each league, and in free battles): the fastest third of each side comes in round 3. Measured on 2026-12-26, battles 5, 7, 9 and 10, both sides "normal":
31 of 48 won after 9 rounds.

**The dungeons** (in place of others in battles 5 and 9, in two battles of each league, and in free battles): two cages in the middle. Whoever opens one has a champion of the first rank of their own people with 60 % health from the next round on.
Measured on 2026-12-26, battles 5, 7 and 9, both sides "normal": 20 of 36 won after 7.8 rounds, and both cages are opened in every battle.

**The misty moor** (in place of others in battles 7 and 9, in one battle of each league, and in free battles): after two clear rounds mist for two, in which nobody reaches further than 2 hexes, then clear again. Measured on 2026-12-26, battles 5, 7,
9 and 11, both sides "normal": 26 of 41 won; in battle 11 it took 11.4 rounds, too long, so it is not used there.

**The arsenal** (in place of others in battles 9 and 10, in one battle of each league, and in free battles): two ballistas for each side between the armies, two bolts each. Measured on 2026-12-26, battles 5, 9 and 10, both sides "normal":
26 of 36 won after 8.3 rounds, and 5.9 of the eight bolts are fired in each battle. In battle 5 it was harder (5 of 12).

**The wild garden** (in place of others in battles 7 and 9, in one battle of each league, and in free battles): brambles (5 health) that grow one hex further over the grass after every second round, but not over the stone paths. Fire from a keg or a blast turns all that hangs
together into ash. Measured on 2026-12-26, battles 5, 7, 9 and 10, both sides "normal": 17 of 24 won after 9.5 rounds, they grow 2.9 times and burn down 2.3 times in each battle. In battle 10 it took 11 rounds, too long, so it is not used there.

**The edge** turns into lava from round 10 on (7 health), ring by ring. Until 0.29.0 it was round 8, which was too early for the maintainer; the law "closing in" went from round 5 to 7 with it.
With round 10, battles 7 and 11, 24 battles: the longest took 15 rounds, 10 won. Before, with round 8, measured on 2026-12-26, battles 7 and 11, both sides "normal", 24 battles with the same seeds: the longest took 12 rounds
instead of 15 and 17, and as many were won (12). With a middle that stays safe battles took as long as before, also when it began in round 6.

**Levers and spike grates** in the same three places: a lever beside each army brings up the spikes of every grate and lets those down that are up. Each works once. Measured on 2026-12-25,
battles 7 and 8, AI on both sides, 22 battles: 30 pulled, 22 of them hurt somebody.

**Fire:** kegs (5 health) and the blasts of the demons (4) leave the ground burning until the end of the next round. Bombs of the dwarves, grenades and plague do not: that way
fire stays the mark of the demons, and a blast in the middle of the enemies is worth more than the hit alone. Measured on 2026-12-25, battles 6, 8, 10 and 12, both sides "normal": 39 of 74 won with spikes and fire, 34 of 59 in 0.22.0, which is no difference
at this number.

**Wood** (palisades, crates, spiked posts), asked for by the maintainer: burns down as soon as fire reaches it, and all around it burns (5 health) until the end of the next round. Palisades stand in the powder store, on the misty moor and where the law "palisades" holds.
Measured on 2026-12-26, powder store, battles 6, 9 and 10, both sides "normal": 21 of 29 won, 6.7 obstacles lost in each, before with the same seeds 21 of 30; law "palisades", league 1, battles 3 and 5, 15 of 22.

Measured on 2026-12-25, strong AI against normal: battles 2 to 12 78 % won (188 battles), on the fixed boards before 73 % (132). The first battle 56 %, before 83 %
(120 each): on the fixed practice yard the player had the better place.

| Obstacle | Rule |
|---|---|
| Powder keg | Rolls 4 hexes when kicked. Blows up when it hits something, is shot at, or another blast reaches it: 14 attack on it and around it, friend and foe |
| Wall | Half the damage from shots for whoever stands right behind it |
| Crates | In the way until a blast sweeps them away or fire burns them down |
| Palisade | As a wall, but made of wood |
| Cage | Whoever stands next to it can free a champion of their own people instead of attacking: 60 % health, fights from the next round on |
| Lever | Whoever stands next to it can pull it once: spike grates and spikes swap |
| Ballista | Whoever stands next to it can fire it: 13 attack for everybody within 5 hexes in a line, straight away from them, friend and foe. Two bolts. Made of wood |
| Pillar | In the way, 25 % less damage from shots |
| Spiked post | 9 health for whoever is pushed or pulled against it, also from right beside it. On the ramparts, in the field of pillars and in the coliseum. Measured on 2026-12-26, battles 3 and 11, both sides "normal", 24 battles: 1.2 times in each |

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

**Traps:** from the second rank on (talent "Craft"), five kinds who shove, pull or throw bombs learn to set one beside themselves, ready again after two turns: grenadier and tomb
guard 8 harm, battering ram and chain warden 10, bombardier 12. The demons have none, fire is their way. What to try: pull or push somebody into it, or bar a bridge.
Measured on 2026-12-25, battle 7, AI on both sides, 32 battles: 47 traps set, 8 stepped into. Most of them bar a way.

**Ranks and talents** (`factions/ranks.ts`), in percent of the first rank. Enemies always have the first talent of each rank.

| Rank | Talent | Health | Attack | Besides |
|---|---|---|---|---|
| 2 | Craft; stamina for kinds that have nothing to learn | 122 | 115 | Craft: a new ability |
| 2 | Might | 114 | 132 | |
| 3 | Plate | 148, after might 140 | 132, after might 150 | Armour +1 |
| 3 | Haste | 134, after might 126 | 132, after might 150 | Speed +1, initiative +3 |
| 3 | Mastery, for whoever has an ability | 134, after might 126 | 132, after might 150 | Every ability a third stronger, one hex further, ready a turn sooner |
| 3 | Craft, after might | 126 | 150 | Learns after all what the others learned on the second rank |
| 3 | Long sight, for shooters without an ability | 134, after might 126 | 132, after might 150 | Range +1 |
| 3 | Frenzy, for fighters without an ability | 134, after might 126 | 152, after might 170 | |

So everybody has three to choose from on the third rank, and there are six ways to get there. Measured on 2026-12-25, league 1, battles 2, 3 and 5, both sides "normal", 54
battles each: plate 46 won, haste 41, the third talent 42, which is no difference at this number.

Forms of the same rank look the same.

## 4. Look

Toy figures on a floating island in the evening. Faction colours: humans blue, orcs green, dark elves violet, demons red, dwarves gold, necromancers
teal. Put together from free parts (`docs/ASSETS.md`) in `look/models.ts`; higher ranks are larger and carry helmets, capes and better shields.

**Light** (`look/moods.ts`): each board has its time of day. Yard: before noon. Brink: cold morning with mist. Ramparts: sunset. Bridges: full moon. Powder: embers.
Columns: high noon. Coliseum: gold of the evening.

**Effects** (`look/effects.ts`): each kind of magic has its colour: holy gold, spirits green, dark elves violet, demons blood and fire, runes blue, the dead teal. Gunpowder
smokes, colossi raise dust, a spark on the barrel says that it can burst. Bubbles rise from whoever is poisoned, lights circle whoever has a shield.

**Sound** (`look/sounds.ts`): steel by default; orcs and demons growl, bones rattle, dwarves fire guns, wardens clink with chains, colossi stamp.

**Music** (`look/music.ts`): one piece for each faction. In the camp one's own is heard, in battle first that of the enemy, then one's own, in turn. Silence for the blow that
decides, so that victory and defeat are heard.

## 5. Ideas

Bosses larger than one hex (D56 says why they are not)

## 6. Concept: gems, talents, a team that grows

Asked for by the maintainer on 2026-12-25, with Idle Heroes as the picture in mind, but with battles fought by hand. That is why we take only half of it:
collecting over many battles would soon be work. **Every victory has to lead to a decision.**

| Part | Rule | Step |
|---|---|---|
| Team | 10 fighters at most. Also shortens the last battles | 1 ✅ |
| Rising | With enough experience nobody rises by themselves any more: it costs gems, more for a higher rank | 1 ✅ |
| Talents | With every rank one of two | 1 ✅ |
| Gems | Before a battle the player chooses between easier and harder enemies; harder ones bring more | 1 ✅ |
| Recruiting | Costs the same gems, open choice, nothing is drawn at random. So the question is always: somebody new, or somebody better? | 1 ✅ |
| Levels | On the third rank 60 experience and 3 gems buy a level: shield 2 more at the start of each battle, 5 levels at most | 2 ✅ |
| Team that stays | After the tournament on into the leagues, six battles each, against ever harder enemies | 2 ✅ |
| Larger talent trees | A third talent on the third rank (§3) | 3 ✅ |
| Merging | Two of different roles, both at least of the second rank, become a colossus of the third for 3 gems | 3 ✅ |
| Equipment | One piece each, for whoever needs it most (§7) | 4 ✅ |
| Bosses | Lead three kinds of battles (§8) | 5 ✅ |
| Seals | A second currency that only bosses bring (§9) | 5 ✅ |

**The catch of step 2, and the answer.** Fixed enemies become too easy, and if they simply grow along, levels mean nothing. So both sides grow, but only the team has a limit:
5 levels. The enemies get one level more in each league, and from the second one on a fifth more of them come a rank higher. At first the team pulls ahead, later the
enemies do. The question is how far it gets. A new tournament still begins with nothing: what is unlocked stays choice, not an advantage.

**Why a level is a shield** and not health or attack: it needs no new rule and no new save format, the AI and the forecast know it already, and everybody sees it (⛨).

Measured on 2026-12-25, both sides "normal", 36 battles for each league (24 for the sixth; about ± 8 points, for the sixth ± 10): league 1 about 70 % won, league 2 69 %, league 3 81 %, league 6
29 %. `npm run ladder -- --division 2 --player normal`. In the code a league is a `division`, because "league" is a faction of the Great Ebb.

**Two currencies, two sources:** everything usual competes for gems. Seals come only from bosses and buy only what gems cannot (§9). The rules count in any resources of the
pack (`purse`, `cost`), so it was data only.

**No events for now**, as the maintainer wishes.

**Merging** (measured on 2026-12-25, 180 battles each, about ± 7 points): two squads in one place are only worth it as a colossus of the *third* rank (43 % won
against 44 % without merging); of the second rank it is 29 %, of the first 20 %. With 10 places it makes more sense than before, because it frees one. It would be a special way
to rise: from two *different* roles, never "three of the same", which would be collecting, not deciding.

**Built like this** (`merge` in `arenas.ts`, `src/core/ladderMerge.ts`): only once the colossus itself is unlocked and its battle has come, so nothing is given away early.
The player chooses the last talent. Experience begins anew, the higher level of the two stays. A colossus cannot merge again. Measured on 2026-12-25, league 1, battles 2, 3
and 5, everything unlocked, both sides "normal", 54 battles each: 43 won without merging, 47 with merging whenever the army is full.

## 7. Equipment

Between the battles the player buys pieces and gives them to fighters (`items` and `ladder.gear` in `arenas.ts`, `src/core/ladderGear.ts`). There is one of each, a fighter
carries one at most, and all of them can be handed out anew before each battle. So the question is never "more", but "who needs it today?".

| Piece | Gems | From battle | |
|---|---|---|---|
| Honed blade | 2 | 3 | Attack +3 |
| Heavy mail | 2 | 3 | Armour +2, initiative −2 |
| Feather boots | 2 | 4 | Speed +1, initiative +3 |
| Heartstone | 3 | 5 | Health +12 |
| Mask of wrath | 3 | 6 | Attack +6, armour −2 |
| Falcon glass | 3 | 7 | Range +1, only for shooters |

Measured on 2026-12-25, battles 5, 8 and 11, both sides "normal", 54 battles each: 36 won without equipment, 32 when a third of the purchases go into it as soon as half of the
army is there, which is no difference at this number. Bought from the beginning it was 29: early on, two gems are missing for one more fighter. So a piece is a choice and not a
must; it pays for itself once the ten places are taken (`npm run ladder -- --gear`).

## 8. Bosses

Battles 6 and 12 and the last one of each league are led by the leader of the faction (`factions/bosses.ts`, `look/bosses.ts`). Each shows with two abilities what the
faction is about. They cannot be shoved, and below half health they do more damage. They have fewer others with them than a usual battle would.

| Leader | Health | Abilities | Below half health |
|---|---|---|---|
| Iron King | 105 | Pushes 3, shields others | +20 % |
| Warlord | 125 | Pushes 4, heals himself | +40 % |
| Shadow Queen | 85 | Pulls 3, poisons, strikes from two hexes | +20 % |
| Ember Lord | 105 | Breathes fire, pulls 3 | +30 % |
| Rune Lord | 100 | Throws bombs, sets traps (14) | +20 % |
| King of the Dead | 100 | Poisons, heals others | +20 % |

With the blow that takes them below half health, the ground around them breaks (`upheaval`), under friend and foe:

| Leader | Ground | Up to | What it means |
|---|---|---|---|
| Iron King | Rubble | 2 hexes | Slow, and cover for whoever stays |
| Warlord | Mud | 2 hexes | Slow: nobody gets away from him quickly |
| Shadow Queen | Webs | 2 hexes | Costs 3 movement, and she strikes from two hexes |
| Ember Lord | Fire | 2 hexes | 5 health for each turn in it, until the end of the next round |
| Rune Lord | Spikes | 1 hex | 8 health for each turn in it |
| King of the Dead | Graves | 2 hexes | 5 health for each turn in it |

Measured on 2026-12-26 with it: battle 6 won 13 of 18 times, battle 12 11 of 18, the last one of league 1 9 of 24 (10 of 24 without it, same seed). So it changes how such a
battle goes, not how hard it is.

What helps against them: poison and ground that hurts go past the armour, traps hold them, and with two at once each one flanks.
Measured on 2026-12-25, both sides "normal", 18 battles each, before the ground broke: battle 6 won 14 times, battle 12 12 times, the last one of league 1 13 times. With larger escorts it had been 3 and 8.

## 9. Seals

Whoever beats a leader gets their seal: 1 in battle 6, 2 in battle 12 and at the end of each league, half as much again against the odds (so 3 instead of 2). Seals buy pieces of
equipment (§7) that let anybody do what otherwise only some kinds can. They are for sale from battle 6 on, so that everybody knows what the first leader is worth.

| Piece | Seals | |
|---|---|---|
| Grappling chain | 1 | Pulls 2 hexes, range 3, ready again after two turns |
| Iron jaws | 1 | Sets a trap with 10 harm beside oneself, after two turns |
| Runestone | 1 | Shield 10 for somebody within 3 hexes, after two turns |
| Phoenix feather | 1 | Heals oneself by 16, after three turns |
| Ember heart | 2 | Blast with attack 11, range 3, leaves fire, after three turns |
| Crown of the defeated | 2 | Health +15, attack +4, armour +1 |

8 seals buy everything: 3 in the tournament, 2 in each league, so it takes until the third league, or less for whoever dares more. After the first leader there is one seal and
four pieces to choose from. Measured on 2026-12-25, both sides "normal", 18 battles each with equipment: battle 8 won 8 times, battle 11 16 times.
