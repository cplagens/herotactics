// The leaders of the factions. Nobody can hire them: they come with their people in a few battles (arenas.ts). Each can do
// two things that show what the whole faction is about, none can be shoved, and all get angry when they are nearly beaten.
// Then the ground around them breaks as well: whoever sees it coming stands elsewhere, or strikes from afar.
import type { UnitDef } from "../../../src/story/types.ts";

export const bosses: Record<string, UnitDef> = {
  humans: {
    ...{ id: "humans.king", health: 105, attack: 15, armour: 4, speed: 3, initiative: 8, range: 1 },
    ...{ steady: true, fury: 20, upheaval: { radius: 2, to: "rubble" } },
    abilities: [
      { use: "push", range: 1, distance: 3, reload: 1 },
      { use: "shield", range: 3, amount: 12, reload: 2 },
    ],
  },
  orcs: {
    ...{ id: "orcs.warlord", health: 125, attack: 16, armour: 2, speed: 3, initiative: 6, range: 1 },
    ...{ steady: true, fury: 40, upheaval: { radius: 2, to: "mud" } },
    abilities: [
      { use: "push", range: 1, distance: 4, reload: 2 },
      { use: "heal", range: 0, amount: 18, reload: 3 },
    ],
  },
  darkelves: {
    ...{ id: "darkelves.queen", health: 85, attack: 15, armour: 2, speed: 4, initiative: 13, range: 2 },
    ...{ steady: true, fury: 20, upheaval: { radius: 2, to: "webs" } },
    abilities: [
      { use: "pull", range: 4, distance: 3, reload: 1 },
      { use: "poison", range: 3, amount: 5, turns: 3, reload: 1 },
    ],
  },
  demons: {
    ...{ id: "demons.overlord", health: 105, attack: 15, armour: 2, speed: 4, initiative: 9, range: 1 },
    ...{ steady: true, fury: 30, upheaval: { radius: 2, burn: { harm: 5, rounds: 1 } } },
    abilities: [
      { use: "blast", range: 3, radius: 1, attack: 12, reload: 2, burn: { harm: 5, rounds: 1 } },
      { use: "pull", range: 4, distance: 3, reload: 2 },
    ],
  },
  dwarves: {
    ...{ id: "dwarves.runelord", health: 100, attack: 14, armour: 5, speed: 2, initiative: 4, range: 1 },
    ...{ steady: true, fury: 20, upheaval: { radius: 1, to: "spikes" } },
    abilities: [
      { use: "blast", range: 4, radius: 1, attack: 12, reload: 2 },
      { use: "trap", range: 1, harm: 14, reload: 2 },
    ],
  },
  necromancers: {
    ...{
      id: "necromancers.deathking",
      health: 100,
      attack: 15,
      armour: 3,
      speed: 3,
      initiative: 7,
      range: 1,
    },
    ...{ steady: true, fury: 20, upheaval: { radius: 2, to: "graves" } },
    abilities: [
      { use: "poison", range: 3, amount: 6, turns: 3, reload: 1 },
      { use: "heal", range: 3, amount: 14, reload: 1 },
    ],
  },
};
