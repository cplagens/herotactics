// Nine kinds for each faction, always in the same order of roles: fighter, shooter, guard, caster, champion, then those
// that victories unlock (arenas.ts): skirmisher, specialist, far shooter, colossus. The fighter is what everybody begins
// with, so it has nothing to explain until its second rank.
import { ranks } from "./ranks.ts";

// Balanced: a wall in front, somebody who heals behind it
const humans = [
  ranks({
    ...{ id: "humans.swordsman", health: 30, attack: 10, armour: 3, speed: 3, initiative: 8, range: 1 },
    later: { use: "push", range: 1, distance: 1 },
  }),
  ranks({ id: "humans.crossbow", health: 20, attack: 9, armour: 1, speed: 3, initiative: 9, range: 4 }),
  ranks({
    ...{ id: "humans.guard", health: 38, attack: 8, armour: 4, speed: 3, initiative: 5, range: 1 },
    ability: { use: "push", range: 1, distance: 2, reload: 1 },
  }),
  ranks({
    ...{ id: "humans.priest", health: 20, attack: 6, armour: 1, speed: 3, initiative: 7, range: 2 },
    ability: { use: "heal", range: 2, amount: 9 },
    later: { use: "shield", range: 3, amount: 8, reload: 2 },
  }),
  ranks({
    ...{ id: "humans.champion", health: 36, attack: 13, armour: 3, speed: 4, initiative: 10, range: 1 },
    later: { use: "push", range: 1, distance: 1 },
  }),
  // Skirmisher: strikes from two hexes, where nobody strikes back
  ranks({
    ...{ id: "humans.lancer", health: 26, attack: 9, armour: 2, speed: 4, initiative: 10, range: 2 },
    later: { use: "push", range: 2, distance: 1, reload: 1 },
  }),
  // Specialist: what the others of this faction cannot do
  ranks({
    ...{ id: "humans.grenadier", health: 24, attack: 8, armour: 1, speed: 3, initiative: 6, range: 2 },
    ability: { use: "blast", range: 3, radius: 1, attack: 9, reload: 2 },
    later: { use: "trap", range: 1, harm: 8, reload: 2 },
  }),
  // Far away, and lost as soon as somebody gets there
  ranks({
    ...{ id: "humans.archmage", health: 17, attack: 11, armour: 1, speed: 2, initiative: 6, range: 5 },
    later: { use: "shield", range: 3, amount: 8, reload: 2 },
  }),
  // Colossus: slow, and takes two or three to bring down
  ranks({
    ...{ id: "humans.goliath", health: 52, attack: 13, armour: 4, speed: 2, initiative: 3, range: 1 },
    later: { use: "push", range: 1, distance: 2, reload: 1 },
  }),
];

// Hit hard, take a lot of damage, throw everybody around
const orcs = [
  ranks({
    ...{ id: "orcs.brawler", health: 34, attack: 11, armour: 1, speed: 3, initiative: 7, range: 1 },
    later: { use: "push", range: 1, distance: 2, reload: 1 },
  }),
  ranks({ id: "orcs.thrower", health: 22, attack: 11, armour: 1, speed: 3, initiative: 8, range: 3 }),
  ranks({
    ...{ id: "orcs.basher", health: 42, attack: 9, armour: 2, speed: 3, initiative: 5, range: 1 },
    ability: { use: "push", range: 1, distance: 3, reload: 2 },
    later: { use: "trap", range: 1, harm: 10, reload: 2 },
  }),
  ranks({
    ...{ id: "orcs.shaman", health: 20, attack: 7, armour: 1, speed: 3, initiative: 8, range: 3 },
    ability: { use: "poison", amount: 4, turns: 3 },
    later: { use: "shield", range: 3, amount: 7, reload: 2 },
  }),
  ranks({ id: "orcs.berserker", health: 36, attack: 16, armour: 1, speed: 4, initiative: 9, range: 1 }),
  ranks({
    ...{ id: "orcs.hunter", health: 28, attack: 10, armour: 1, speed: 4, initiative: 9, range: 2 },
    later: { use: "pull", range: 3, distance: 1, reload: 1 },
  }),
  ranks({
    ...{ id: "orcs.brewer", health: 30, attack: 8, armour: 1, speed: 3, initiative: 6, range: 1 },
    ability: { use: "heal", range: 2, amount: 9 },
    later: { use: "shield", range: 2, amount: 7, reload: 2 },
  }),
  ranks({
    ...{ id: "orcs.hurler", health: 22, attack: 13, armour: 1, speed: 2, initiative: 4, range: 4 },
    later: { use: "push", range: 3, distance: 1, reload: 1 },
  }),
  ranks({
    ...{ id: "orcs.troll", health: 60, attack: 15, armour: 1, speed: 2, initiative: 4, range: 1 },
    ability: { use: "heal", range: 0, amount: 10, reload: 2 },
  }),
];

// First to act and hard to catch, but they fall quickly. Pull single enemies out of the line
const darkelves = [
  ranks({
    ...{ id: "darkelves.blade", health: 29, attack: 11, armour: 2, speed: 4, initiative: 11, range: 1 },
    later: { use: "poison", amount: 3, turns: 2, reload: 1 },
  }),
  ranks({
    ...{ id: "darkelves.archer", health: 20, attack: 10, armour: 1, speed: 3, initiative: 11, range: 4 },
    later: { use: "poison", amount: 3, turns: 3, reload: 2 },
  }),
  ranks({
    ...{ id: "darkelves.warden", health: 33, attack: 9, armour: 3, speed: 3, initiative: 8, range: 1 },
    ability: { use: "pull", range: 3, distance: 2, reload: 1 },
    later: { use: "trap", range: 1, harm: 10, reload: 2 },
  }),
  ranks({
    ...{ id: "darkelves.witch", health: 21, attack: 9, armour: 1, speed: 3, initiative: 10, range: 3 },
    ability: { use: "push", range: 3, distance: 2, reload: 1 },
    later: { use: "poison", amount: 4, turns: 3, reload: 1 },
  }),
  ranks({ id: "darkelves.assassin", health: 30, attack: 15, armour: 2, speed: 5, initiative: 13, range: 1 }),
  ranks({
    ...{ id: "darkelves.knifer", health: 22, attack: 10, armour: 1, speed: 5, initiative: 13, range: 2 },
    later: { use: "poison", amount: 3, turns: 2, reload: 1 },
  }),
  ranks({
    ...{ id: "darkelves.weaver", health: 22, attack: 8, armour: 1, speed: 3, initiative: 9, range: 3 },
    ability: { use: "barrier", range: 2, spread: 1, rounds: 1, reload: 2 },
    later: { use: "shield", range: 3, amount: 7, reload: 2 },
  }),
  ranks({
    ...{ id: "darkelves.nighthunter", health: 16, attack: 12, armour: 0, speed: 3, initiative: 9, range: 5 },
    later: { use: "poison", amount: 4, turns: 2, reload: 2 },
  }),
  ranks({
    ...{ id: "darkelves.obsidian", health: 46, attack: 13, armour: 4, speed: 3, initiative: 7, range: 1 },
    ability: { use: "pull", range: 3, distance: 2, reload: 2 },
  }),
];

// Fire: hits friend and foe, and the ground goes on burning
const demons = [
  ranks({
    ...{ id: "demons.imp", health: 28, attack: 10, armour: 2, speed: 4, initiative: 9, range: 1 },
    later: { use: "push", range: 1, distance: 1 },
  }),
  ranks({
    ...{ id: "demons.spitter", health: 20, attack: 8, armour: 1, speed: 3, initiative: 8, range: 3 },
    ability: { use: "blast", range: 3, radius: 1, attack: 9, reload: 2, burn: { harm: 4, rounds: 1 } },
  }),
  ranks({
    ...{ id: "demons.horned", health: 38, attack: 9, armour: 3, speed: 3, initiative: 6, range: 1 },
    ability: { use: "push", range: 1, distance: 2, reload: 1 },
  }),
  ranks({
    ...{ id: "demons.tormentor", health: 21, attack: 8, armour: 1, speed: 3, initiative: 8, range: 3 },
    ability: { use: "pull", range: 4, distance: 3, reload: 1 },
    later: { use: "poison", amount: 4, turns: 2, reload: 1 },
  }),
  ranks({ id: "demons.fiend", health: 36, attack: 14, armour: 2, speed: 4, initiative: 9, range: 1 }),
  ranks({
    ...{ id: "demons.lasher", health: 25, attack: 9, armour: 1, speed: 5, initiative: 10, range: 2 },
    later: { use: "pull", range: 3, distance: 1, reload: 1 },
  }),
  ranks({
    ...{ id: "demons.bloodpriest", health: 24, attack: 8, armour: 1, speed: 3, initiative: 7, range: 2 },
    ability: { use: "heal", range: 3, amount: 8 },
    later: { use: "poison", amount: 3, turns: 3, reload: 1 },
  }),
  ranks({
    ...{ id: "demons.warlock", health: 17, attack: 11, armour: 1, speed: 2, initiative: 6, range: 5 },
    later: { use: "blast", range: 4, radius: 1, attack: 9, reload: 2, burn: { harm: 4, rounds: 1 } },
  }),
  ranks({
    ...{ id: "demons.behemoth", health: 54, attack: 15, armour: 2, speed: 2, initiative: 5, range: 1 },
    ability: { use: "blast", range: 2, radius: 1, attack: 10, reload: 2, burn: { harm: 4, rounds: 1 } },
  }),
];

// Slow and hard to hurt. Bombs instead of magic
const dwarves = [
  ranks({
    ...{ id: "dwarves.axeman", health: 32, attack: 10, armour: 2, speed: 3, initiative: 6, range: 1 },
    later: { use: "push", range: 1, distance: 1 },
  }),
  ranks({ id: "dwarves.marksman", health: 21, attack: 9, armour: 1, speed: 2, initiative: 7, range: 4 }),
  ranks({
    ...{ id: "dwarves.shieldbearer", health: 38, attack: 8, armour: 4, speed: 2, initiative: 4, range: 1 },
    ability: { use: "barrier", range: 1, spread: 1, rounds: 1, reload: 2 },
    later: { use: "push", range: 1, distance: 1 },
  }),
  ranks({
    ...{ id: "dwarves.runesmith", health: 24, attack: 7, armour: 2, speed: 3, initiative: 6, range: 2 },
    ability: { use: "shield", range: 3, amount: 9, reload: 1 },
    later: { use: "heal", range: 2, amount: 8 },
  }),
  ranks({
    ...{ id: "dwarves.bombardier", health: 25, attack: 9, armour: 1, speed: 3, initiative: 5, range: 1 },
    ability: { use: "blast", range: 4, radius: 1, attack: 10, reload: 2 },
    later: { use: "trap", range: 1, harm: 12, reload: 2 },
  }),
  ranks({
    ...{ id: "dwarves.hammerer", health: 28, attack: 10, armour: 2, speed: 3, initiative: 8, range: 2 },
    later: { use: "push", range: 2, distance: 1, reload: 1 },
  }),
  ranks({
    ...{ id: "dwarves.hookman", health: 30, attack: 9, armour: 3, speed: 3, initiative: 6, range: 1 },
    ability: { use: "pull", range: 3, distance: 2, reload: 1 },
    later: { use: "push", range: 1, distance: 2, reload: 1 },
  }),
  ranks({
    ...{ id: "dwarves.cannoneer", health: 20, attack: 12, armour: 2, speed: 2, initiative: 3, range: 5 },
    later: { use: "blast", range: 4, radius: 1, attack: 10, reload: 2 },
  }),
  ranks({
    ...{ id: "dwarves.golem", health: 54, attack: 12, armour: 5, speed: 2, initiative: 2, range: 1 },
    later: { use: "shield", range: 0, amount: 10, reload: 2 },
  }),
];

// Many small wounds that go on hurting, and somebody who mends the bones
const necromancers = [
  ranks({
    ...{ id: "necromancers.skeleton", health: 30, attack: 10, armour: 2, speed: 3, initiative: 8, range: 1 },
    later: { use: "poison", amount: 3, turns: 2, reload: 1 },
  }),
  ranks({ id: "necromancers.archer", health: 20, attack: 10, armour: 1, speed: 3, initiative: 9, range: 4 }),
  ranks({
    ...{ id: "necromancers.boneguard", health: 36, attack: 9, armour: 4, speed: 3, initiative: 5, range: 1 },
    ability: { use: "push", range: 1, distance: 2, reload: 1 },
    later: { use: "trap", range: 1, harm: 8, reload: 2 },
  }),
  ranks({
    ...{ id: "necromancers.caller", health: 21, attack: 8, armour: 1, speed: 3, initiative: 8, range: 3 },
    ability: { use: "poison", amount: 5, turns: 2 },
    later: { use: "heal", range: 3, amount: 9 },
  }),
  ranks({
    ...{ id: "necromancers.reaper", health: 36, attack: 14, armour: 2, speed: 3, initiative: 9, range: 1 },
    later: { use: "pull", range: 3, distance: 2, reload: 1 },
  }),
  ranks({
    ...{ id: "necromancers.wraith", health: 22, attack: 9, armour: 1, speed: 5, initiative: 11, range: 2 },
    later: { use: "poison", amount: 3, turns: 2, reload: 1 },
  }),
  ranks({
    ...{ id: "necromancers.plague", health: 26, attack: 8, armour: 1, speed: 3, initiative: 6, range: 2 },
    ability: { use: "blast", range: 3, radius: 1, attack: 8, reload: 2 },
    later: { use: "poison", amount: 4, turns: 3, reload: 1 },
  }),
  ranks({
    ...{ id: "necromancers.lich", health: 18, attack: 11, armour: 1, speed: 2, initiative: 7, range: 5 },
    later: { use: "shield", range: 3, amount: 8, reload: 2 },
  }),
  ranks({
    ...{ id: "necromancers.bonegiant", health: 54, attack: 14, armour: 2, speed: 2, initiative: 3, range: 1 },
    later: { use: "poison", amount: 4, turns: 2, reload: 1 },
  }),
];

/** What it costs to recruit somebody, by role. */
const PRICES = [3, 3, 3, 4, 5, 4, 4, 5, 6];

const all = { humans, orcs, darkelves, demons, dwarves, necromancers };
export const units = Object.values(all).flatMap((kinds) =>
  kinds.flatMap(([first, ...higher], role) =>
    first ? [{ ...first, cost: { gems: PRICES[role] ?? 0 } }, ...higher] : [],
  ),
);
/** Kinds of the first rank, by role. */
export const armies: Record<string, string[]> = Object.fromEntries(
  Object.entries(all).map(([faction, kinds]) => [faction, kinds.map(([first]) => first?.id ?? "")]),
);
