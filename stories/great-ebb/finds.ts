import type { FindDef } from "../../src/story/types.ts";

// What lies about on the Bed. Always a safe choice beside one that costs something: health, gold or water. Worth about
// a day of income, so that a detour of a day pays. First guesses
export const finds = [
  {
    id: "rainpool",
    choices: [
      { id: "rest", heal: 40 },
      { id: "fill", give: { water: 10 } },
    ],
  },
  {
    id: "beacon",
    choices: [
      { id: "light", cost: { gold: 20 }, reveal: 8 },
      { id: "logbook", experience: 30 },
    ],
  },
  {
    id: "castaways",
    choices: [
      {
        id: "take",
        cost: { water: 6 },
        joins: { league: "league.dockhand", deepfolk: "deepfolk.tideguard", saltorder: "saltorder.ringer" },
      },
      { id: "ask", reveal: 6 },
    ],
  },
  {
    id: "bell",
    choices: [
      { id: "dive", give: { pearls: 1 }, hurt: 20 },
      { id: "scrap", give: { salvage: 8 } },
    ],
  },
  {
    id: "freighter",
    choices: [
      { id: "hold", give: { gold: 40, salvage: 10 }, hurt: 15 },
      { id: "deck", give: { gold: 40 } },
    ],
  },
  {
    id: "strongbox",
    choices: [
      { id: "blast", give: { gold: 60 } },
      { id: "saw", cost: { salvage: 4 }, give: { gold: 60, pearls: 1 } },
    ],
  },
  {
    id: "altar",
    choices: [
      { id: "offer", cost: { gold: 40 }, experience: 60 },
      { id: "plunder", give: { pearls: 1 }, hurt: 25 },
      { id: "kneel", experience: 20 },
    ],
  },
] satisfies FindDef[];
