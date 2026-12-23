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
      "map.hangar": "Hangar",
    },
  },
  look: { theme, assets: { "faction.amber": "amber.svg" } },
} satisfies StoryPack;
