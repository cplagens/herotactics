import type { BattleDef } from "../../src/story/types.ts";

export const battles = [
  // Dry against wet around the ford in the middle, one of each tier-1 line; two dockhands, so that flanking
  // suggests itself. AI against AI on normal the league wins about 8 of 10: this is where a new player begins
  {
    id: "ford",
    map: "shoals",
    attacker: {
      faction: "league",
      squads: [
        { unit: "league.dockhand", column: 2, row: 3 },
        { unit: "league.harpooner", column: 1, row: 4 },
        { unit: "league.doctor", column: 1, row: 3 },
        { unit: "league.dockhand", column: 1, row: 5 },
      ],
    },
    defender: {
      faction: "deepfolk",
      squads: [
        { unit: "deepfolk.tideguard", column: 8, row: 4 },
        { unit: "deepfolk.eel", column: 8, row: 5 },
        { unit: "deepfolk.singer", column: 9, row: 4 },
        { unit: "deepfolk.jellyfish", column: 8, row: 3 },
      ],
    },
  },
  // Practice battles, in the order in which they are meant to be played: one new idea each. Check that the lesson
  // decides them with `npm run sim -- --practice`
  // Flanking: two dockhands on one enemy
  {
    id: "pincers",
    map: "saltpan",
    practice: true,
    attacker: {
      faction: "league",
      squads: [
        { unit: "league.dockhand", column: 1, row: 1 },
        { unit: "league.dockhand", column: 1, row: 2 },
      ],
    },
    defender: {
      faction: "deepfolk",
      squads: [
        { unit: "deepfolk.tideguard", column: 4, row: 2 },
        { unit: "deepfolk.eel", column: 6, row: 1 },
        { unit: "deepfolk.eel", column: 6, row: 3 },
      ],
    },
  },
  // Only neighbours strike back: harpooners shoot past the dockhand
  {
    id: "distance",
    map: "causeway",
    practice: true,
    attacker: {
      faction: "league",
      squads: [
        { unit: "league.dockhand", column: 2, row: 2 },
        { unit: "league.harpooner", column: 1, row: 1 },
        { unit: "league.harpooner", column: 1, row: 3 },
      ],
    },
    defender: {
      faction: "deepfolk",
      squads: [
        { unit: "deepfolk.tideguard", column: 7, row: 1 },
        { unit: "deepfolk.tideguard", column: 7, row: 3 },
        { unit: "deepfolk.tideguard", column: 7, row: 2 },
      ],
    },
  },
  // Hold the breach and heal instead of running into the shallows
  {
    id: "gap",
    map: "breach",
    practice: true,
    attacker: {
      faction: "league",
      squads: [
        { unit: "league.dockhand", column: 2, row: 2 },
        { unit: "league.dockhand", column: 2, row: 3 },
        { unit: "league.doctor", column: 1, row: 2 },
      ],
    },
    defender: {
      faction: "deepfolk",
      squads: [
        { unit: "deepfolk.tideguard", column: 6, row: 2 },
        { unit: "deepfolk.eel", column: 6, row: 3 },
        { unit: "deepfolk.eel", column: 7, row: 3 },
      ],
    },
  },
] satisfies BattleDef[];
