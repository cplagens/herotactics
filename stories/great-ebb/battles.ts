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
  // The Salt Order against both others, one of each of its lines. First guesses, measured with `npm run sim -- --sides`
  // Harpoons and guns reach across a salt line, dockhands do not
  {
    id: "saltline",
    map: "shoals",
    attacker: {
      faction: "saltorder",
      squads: [
        { unit: "saltorder.pillar", column: 2, row: 3 },
        { unit: "saltorder.liner", column: 2, row: 4 },
        { unit: "saltorder.slinger", column: 1, row: 3 },
        { unit: "saltorder.ringer", column: 1, row: 4 },
      ],
    },
    defender: {
      faction: "league",
      squads: [
        { unit: "league.dockhand", column: 8, row: 3 },
        { unit: "league.dockhand", column: 8, row: 4 },
        { unit: "league.harpooner", column: 9, row: 4 },
        { unit: "league.gunner", column: 9, row: 3 },
      ],
    },
  },
  // One side floods the ford, the other dries it
  {
    id: "dryford",
    map: "shoals",
    attacker: {
      faction: "saltorder",
      squads: [
        { unit: "saltorder.pillar", column: 2, row: 3 },
        { unit: "saltorder.liner", column: 2, row: 4 },
        { unit: "saltorder.slinger", column: 1, row: 3 },
        { unit: "saltorder.ringer", column: 1, row: 4 },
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
  // Shoot from above, and out of the coral if it has to be
  {
    id: "heights",
    map: "ridge",
    practice: true,
    attacker: {
      faction: "league",
      squads: [
        { unit: "league.harpooner", column: 0, row: 1 },
        { unit: "league.harpooner", column: 0, row: 3 },
        { unit: "league.dockhand", column: 0, row: 2 },
      ],
    },
    defender: {
      faction: "deepfolk",
      squads: [
        { unit: "deepfolk.singer", column: 8, row: 1 },
        { unit: "deepfolk.singer", column: 8, row: 3 },
        { unit: "deepfolk.tideguard", column: 7, row: 2 },
        { unit: "deepfolk.jellyfish", column: 8, row: 2 },
      ],
    },
  },
  // Pushed or pulled off the ledge, even an armoured squad is hurt
  {
    id: "cliff",
    map: "ledge",
    practice: true,
    attacker: {
      faction: "league",
      squads: [
        { unit: "league.dockhand", column: 1, row: 2 },
        { unit: "league.harpooner", column: 0, row: 2 },
      ],
    },
    defender: {
      faction: "deepfolk",
      squads: [
        { unit: "deepfolk.tideguard", column: 6, row: 2 },
        { unit: "deepfolk.tideguard", column: 7, row: 2 },
      ],
    },
  },
  // First the blast into the crowd, then everyone else
  {
    id: "volley",
    map: "narrows",
    practice: true,
    attacker: {
      faction: "league",
      squads: [
        { unit: "league.gunner", column: 1, row: 2 },
        { unit: "league.dockhand", column: 2, row: 2 },
        { unit: "league.dockhand", column: 2, row: 3 },
        { unit: "league.harbourmaster", column: 1, row: 3 },
      ],
    },
    defender: {
      faction: "deepfolk",
      squads: [
        { unit: "deepfolk.tideguard", column: 6, row: 2 },
        { unit: "deepfolk.tideguard", column: 6, row: 3 },
        { unit: "deepfolk.eel", column: 7, row: 2 },
        { unit: "deepfolk.eel", column: 7, row: 3 },
        { unit: "deepfolk.singer", column: 7, row: 4 },
      ],
    },
  },
] satisfies BattleDef[];
