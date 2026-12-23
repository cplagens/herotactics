// The second story from the start (ARCHITECTURE §7.4): small, dry and different, so that nothing in the engine
// silently relies on the first one. In one file, because it stays this small.
import type { StoryPack } from "../../../../src/story/types.ts";
import { theme } from "./look/theme.ts";

export default {
  id: "mini",
  version: "1.0.0",
  engine: 1,
  resources: [
    { id: "credits", role: "money" },
    { id: "parts", role: "build" },
  ],
  terrain: [
    { id: "deck", moveCost: 1 },
    { id: "rubble", moveCost: 2, cover: 25 },
    { id: "bulkhead", moveCost: null },
  ],
  factions: [{ id: "amber" }, { id: "violet" }],
  units: [
    { id: "welder", health: 20, attack: 9, armour: 3, speed: 3, initiative: 8, range: 1 },
    {
      id: "slinger",
      health: 12,
      attack: 7,
      armour: 1,
      speed: 2,
      moveCosts: { rubble: 1 },
      initiative: 10,
      range: 3,
    },
    // One or two abilities each, together the whole catalogue
    {
      id: "winch",
      health: 16,
      attack: 5,
      armour: 2,
      speed: 2,
      initiative: 9,
      range: 1,
      abilities: [
        { use: "pull", range: 4, distance: 2 },
        { use: "push", range: 2, distance: 2 },
      ],
    },
    {
      id: "medic",
      health: 12,
      attack: 4,
      armour: 1,
      speed: 3,
      initiative: 9,
      range: 1,
      abilities: [
        { use: "heal", amount: 5 },
        { use: "shield", range: 2, amount: 4 },
      ],
    },
    {
      id: "chemist",
      health: 12,
      attack: 4,
      armour: 1,
      speed: 2,
      initiative: 9,
      range: 2,
      abilities: [
        { use: "poison", amount: 3, turns: 2 },
        { use: "changeTerrain", from: ["deck", "rubble"], to: "bulkhead" },
      ],
    },
  ],
  maps: [
    {
      id: "hangar",
      legend: { d: "deck", r: "rubble", b: "bulkhead" },
      rows: ["d0 d0 r0 d0 d0", "d0 b0 r1 b0 d0", "d0 d0 d1 d0 d0", "d0 b0 r1 b0 d0", "d0 d0 r0 d0 d0"],
    },
  ],
  texts: {
    en: {
      "story.name": "Mini",
      "story.intro": "Two crews, one hangar.",
      "resource.credits": "Credits",
      "resource.parts": "Parts",
      "terrain.deck": "Deck",
      "terrain.rubble": "Rubble",
      "terrain.bulkhead": "Bulkhead",
      "faction.amber": "Amber crew",
      "faction.violet": "Violet crew",
      "unit.welder": "Welders",
      "unit.slinger": "Slingers",
      "unit.winch": "Winch crew",
      "unit.medic": "Medics",
      "unit.chemist": "Chemists",
      "map.hangar": "Hangar",
    },
    de: {
      "story.name": "Mini",
      "story.intro": "Zwei Mannschaften, ein Hangar.",
      "resource.credits": "Credits",
      "resource.parts": "Teile",
      "terrain.deck": "Deck",
      "terrain.rubble": "Trümmer",
      "terrain.bulkhead": "Schott",
      "faction.amber": "Gelbe Mannschaft",
      "faction.violet": "Violette Mannschaft",
      "unit.welder": "Schweißer",
      "unit.slinger": "Schleuderer",
      "unit.winch": "Windenmannschaft",
      "unit.medic": "Sanitäter",
      "unit.chemist": "Chemiker",
      "map.hangar": "Hangar",
    },
  },
  look: { theme, assets: { "faction.amber": "amber.svg" } },
} satisfies StoryPack;
