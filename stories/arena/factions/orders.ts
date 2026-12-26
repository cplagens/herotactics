import type { OrderDef } from "../../../src/story/types.ts";

// One for each faction, once in a battle. Each has a moment of its own that has to be waited for or brought about: a line
// that stands together, enemies on all sides, a first round of blows, a crowd
export const orders = {
  humans: { id: "shield-wall", use: "shield", amount: 8 },
  orcs: { id: "bloodlust", use: "strike", harm: 6 },
  darkelves: { id: "serpent-bite", use: "poison", amount: 3, turns: 2 },
  demons: { id: "hellfire", use: "burn", harm: 6, rounds: 1 },
  dwarves: { id: "fresh-powder", use: "reload" },
  necromancers: { id: "bones-rise", use: "heal", amount: 7 },
} satisfies Record<string, OrderDef>;
