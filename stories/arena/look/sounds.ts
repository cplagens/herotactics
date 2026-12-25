// What the battles sound like. Files: `npm run sounds`, sources in docs/ASSETS.md.
import type { SoundDef, SoundDefs, SoundsLook } from "../../../src/story/sound.ts";
import { FORMS } from "../factions/ranks.ts";

/** "blade", 3 → sounds/blade-1.mp3 to blade-3.mp3 */
const takes = (name: string, count: number, loud = 100): SoundDef => ({
  files: Array.from({ length: count }, (_, index) => `sounds/${name}-${index + 1}.mp3`),
  loud,
});

const blunt: SoundDefs = { strike: takes("blunt", 2) };
const chain: SoundDefs = { push: takes("pull", 1, 80) };
const gun: SoundDefs = { shoot: takes("gun", 2, 85) };
const thrown: SoundDefs = { shoot: takes("throw", 1, 90), impact: takes("blade", 3, 80) };
const fire: SoundDefs = { shoot: takes("fire", 2, 90), impact: takes("impact", 3, 80) };
const magic: SoundDefs = { shoot: takes("magic", 2, 60) };
/** From two hexes away with something long: the weapon is swung, nothing flies. */
const reach: SoundDefs = { shoot: takes("swing", 3, 50), impact: takes("blade", 3, 80) };
const boulder: SoundDefs = { shoot: takes("throw", 1, 90), impact: takes("push", 2, 90) };
const heavy: SoundDefs = { strike: takes("push", 2, 110), step: takes("kick", 1, 40) };
const bones: SoundDefs = { rout: takes("bones", 1, 90) };
const beast: SoundDefs = { rout: takes("growl", 2, 80) };

const kinds: Readonly<Record<string, SoundDefs>> = {
  "humans.guard": blunt,
  "humans.priest": magic,
  "orcs.brawler": { ...blunt, ...beast },
  "orcs.thrower": { ...thrown, ...beast },
  "orcs.basher": { ...blunt, ...beast },
  "orcs.shaman": { ...magic, ...beast },
  "orcs.berserker": beast,
  "darkelves.warden": chain,
  "darkelves.witch": magic,
  "demons.imp": beast,
  "demons.spitter": { ...fire, ...beast },
  "demons.horned": { ...blunt, ...beast },
  "demons.tormentor": { ...magic, ...chain, ...beast },
  "demons.fiend": beast,
  "dwarves.marksman": gun,
  "dwarves.shieldbearer": blunt,
  "dwarves.runesmith": { ...magic, ...blunt },
  "dwarves.bombardier": { ...blunt, shoot: takes("throw", 1, 90) },
  "necromancers.skeleton": bones,
  "necromancers.archer": bones,
  "necromancers.boneguard": { ...blunt, ...bones },
  "necromancers.caller": magic,
  "necromancers.reaper": chain,
  "humans.lancer": reach,
  "humans.grenadier": { shoot: takes("throw", 1, 90) },
  "humans.archmage": magic,
  "humans.goliath": heavy,
  "orcs.hunter": { ...reach, ...beast },
  "orcs.brewer": { ...blunt, ...beast },
  "orcs.hurler": { ...boulder, ...beast },
  "orcs.troll": { ...heavy, ...beast },
  "darkelves.knifer": thrown,
  "darkelves.weaver": magic,
  "darkelves.obsidian": { ...heavy, ...chain },
  "demons.lasher": { ...reach, ...chain, ...beast },
  "demons.bloodpriest": { ...magic, ...beast },
  "demons.warlock": { ...fire, ...beast },
  "demons.behemoth": { ...heavy, ...beast, shoot: takes("fire", 2, 100) },
  "dwarves.hammerer": { ...boulder, ...blunt },
  "dwarves.hookman": chain,
  "dwarves.cannoneer": { shoot: takes("gun", 2, 110) },
  "dwarves.golem": heavy,
  "necromancers.wraith": magic,
  "necromancers.plague": { shoot: takes("throw", 1, 90), ...bones },
  "necromancers.lich": magic,
  "necromancers.bonegiant": { ...heavy, ...bones },
};
const leaders: Readonly<Record<string, SoundDefs>> = {
  "humans.king": { ...heavy, strike: takes("blade", 3, 110) },
  "orcs.warlord": { ...heavy, ...beast },
  "darkelves.queen": { ...magic, ...chain },
  "demons.overlord": { ...heavy, ...chain, ...beast, shoot: takes("fire", 2, 100) },
  "dwarves.runelord": { ...heavy, shoot: takes("throw", 1, 90) },
  "necromancers.deathking": { ...heavy, ...bones },
};

export const sounds = {
  cues: {
    step: takes("step", 4, 28),
    swing: takes("swing", 3, 35),
    strike: takes("blade", 3, 85),
    shoot: takes("bow", 2, 75),
    impact: takes("impact", 3, 85),
    block: takes("block", 2, 70),
    cast: takes("magic", 2, 60),
    push: takes("push", 2),
    heal: takes("heal", 1, 60),
    shield: takes("shield", 1, 60),
    poison: takes("poison", 2, 60),
    barrier: takes("barrier", 1, 80),
    kick: takes("kick", 1, 90),
    roll: takes("roll", 1, 55),
    burst: takes("burst", 2, 130),
    break: takes("break", 2, 80),
    drop: takes("drop", 1, 70),
    rout: takes("fall", 2, 80),
    // They throw their weapons down
    retreat: takes("fall", 2, 60),
    win: takes("win", 1, 70),
    lose: takes("lose", 1, 75),
  },
  units: {
    ...Object.fromEntries(
      Object.entries(kinds).flatMap(([id, defs]) => FORMS.map(({ end }) => [id + end, defs])),
    ),
    ...leaders,
  },
} satisfies SoundsLook;
