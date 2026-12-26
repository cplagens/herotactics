import type { OrderDef } from "../../../src/story/types.ts";

// Two for each faction, of which one goes along into a battle and can be given once. Each has a moment of its own that has
// to be waited for or brought about: a line that stands together, enemies on all sides, a first round of blows, a crowd. The
// second one asks for another way to fight than the first
export const orders = {
  humans: [
    { id: "shield-wall", use: "shield", amount: 8 },
    { id: "prayer", use: "heal", amount: 6 },
  ],
  orcs: [
    { id: "bloodlust", use: "strike", harm: 6 },
    { id: "war-cry", use: "repel", distance: 1 },
  ],
  darkelves: [
    { id: "serpent-bite", use: "poison", amount: 3, turns: 2 },
    { id: "night-veil", use: "guard" },
  ],
  demons: [
    { id: "hellfire", use: "burn", harm: 6, rounds: 1 },
    { id: "ember-pact", use: "reload" },
  ],
  dwarves: [
    { id: "fresh-powder", use: "reload" },
    { id: "hammer-blow", use: "repel", distance: 1 },
  ],
  necromancers: [
    { id: "bones-rise", use: "heal", amount: 7 },
    { id: "plague-wind", use: "poison", amount: 3, turns: 2 },
  ],
} satisfies Record<string, readonly OrderDef[]>;
