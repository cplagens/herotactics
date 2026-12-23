// What the world map shows of a game. Belongs to the entry point, like battleLooks.ts: it brings together the rules,
// the look of the story and the choice of the player.
import { type Hex, hexKey, sameHex } from "./core/hex.ts";
import { changedField, cycleOf, phaseOn } from "./core/modules/terrainCycle.ts";
import type { FactionId } from "./core/state.ts";
import { daysOnWay, heroPath, heroPathsToday } from "./core/world/move.ts";
import { territoryOf } from "./core/world/regions.ts";
import { inSight, knownFields } from "./core/world/sight.ts";
import {
  cityOn,
  findOn,
  type Hero,
  type HeroId,
  originalFields,
  outpostOn,
  type WorldState,
  worldFields,
} from "./core/world/state.ts";
import { storyText } from "./i18n/i18n.ts";
import type { StoryPack } from "./story/types.ts";
import type { Piece, WorldPicture } from "./view/game.ts";
import type { UnitLooks } from "./view/tokens.ts";

/** What stays the same as long as the game does: worked out once for each step. */
export type WorldGround = Pick<WorldPicture, "fields" | "faded" | "borders" | "pieces">;

const PLAIN = { size: 1, weapon: 1 };

export function groundOf(
  story: StoryPack,
  looks: UnitLooks,
  world: WorldState,
  viewer: FactionId,
  before: WorldGround | null,
): WorldGround {
  const known = knownFields(story, world, viewer);
  // The same object as long as nothing was discovered or changed: the map then stays as it is drawn
  const same =
    before?.fields.size === known.size &&
    [...known].every(([key, field]) => before.fields.get(key) === field);
  const fields = same ? before.fields : known;
  const seen = inSight(story, world, viewer);
  const faded = new Set([...fields.keys()].filter((key) => !seen.has(key)));
  return { fields, faded, borders: bordersOf(story, world, fields), pieces: piecesOf(story, looks, world) };
}

function bordersOf(story: StoryPack, world: WorldState, known: WorldGround["fields"]) {
  const lands = new Map<FactionId, Hex[]>();
  const fields = worldFields(story, world);
  for (const [key, faction] of territoryOf(story, world)) {
    const field = fields.get(key);
    if (field && known.has(key)) lands.set(faction, [...(lands.get(faction) ?? []), field.hex]);
  }
  return [...lands].map(([faction, hexes]) => ({ colour: colourOf(story, faction), hexes }));
}

function piecesOf(story: StoryPack, looks: UnitLooks, world: WorldState): Piece[] {
  const figures = story.look.figures ?? {};
  const place = (key: string, hex: Hex, faction: FactionId | null, name: string): Piece => ({
    id: hexKey(hex),
    hex,
    figure: figures[key] ?? null,
    letters: name.slice(0, 1).toUpperCase(),
    build: PLAIN,
    colour: colourOf(story, faction),
    walks: false,
    badge: null,
  });
  /** One figure stands for all, a number says how many there are. */
  const army = (id: string, hex: Hex, unit: string, faction: FactionId, squads: number): Piece => {
    const look = looks.get(unit);
    return {
      id,
      hex,
      figure: look?.figure ?? null,
      letters: look?.letters ?? "?",
      build: look?.build ?? PLAIN,
      colour: colourOf(story, faction),
      walks: true,
      badge: String(squads),
    };
  };
  return [
    ...world.cities.map(({ hex, faction }) =>
      place(`city.${faction}`, hex, faction, storyText(story.texts, `faction.${faction}`)),
    ),
    ...world.outposts.map(({ hex, outpost, owner }) =>
      place(`outpost.${outpost}`, hex, owner, storyText(story.texts, `outpost.${outpost}`)),
    ),
    ...world.finds.map(({ hex, find }) =>
      place(`find.${find}`, hex, null, storyText(story.texts, `find.${find}`)),
    ),
    ...world.guards.map(({ id, hex, squads, faction }) =>
      army(id, hex, squads[0]?.unit ?? "", faction, squads.length),
    ),
    ...world.heroes.map(({ id, hex, unit, faction, squads }) =>
      army(id, hex, unit, faction, squads.length + 1),
    ),
  ];
}

/** The world while somebody walks: whoever comes out of the fog or goes into it is seen on the way all the same. */
export function withWalker(before: WorldState, after: WorldState, id: HeroId, hex: Hex): WorldState {
  const hero = [...after.heroes, ...before.heroes].find((one) => one.id === id);
  if (!hero) return before;
  return { ...before, heroes: [...before.heroes.filter((one) => one.id !== id), { ...hero, hex }] };
}

export function colourOf({ look }: StoryPack, faction: FactionId | null) {
  const { factions, colours } = look.theme;
  return (faction !== null && factions[faction]?.colour) || colours.muted;
}

/** Places the hero can go to that are not theirs yet, the nearest first. */
export function goalsOf(story: StoryPack, world: WorldState, hero: Hero): Hex[] {
  const places = [
    ...world.outposts.filter(({ owner }) => owner !== hero.faction),
    ...world.finds,
    ...world.guards.filter(({ hex }) => !outpostOn(world, hex) && !findOn(world, hex)),
    ...world.cities.filter(({ faction }) => faction !== hero.faction),
    // In their city they are already there
    ...world.heroes.filter(({ faction, hex }) => faction !== hero.faction && !cityOn(world, hex)),
  ];
  return places
    .flatMap(({ hex }) => {
      const path = sameHex(hex, hero.hex) ? null : heroPath(story, world, hero, hex);
      return path ? [{ hex, cost: path.cost }] : [];
    })
    .sort((a, b) => a.cost - b.cost)
    .map(({ hex }) => hex);
}

/** Where a hero can still get to today, without the hex they stand on. */
export const reachToday = (story: StoryPack, world: WorldState, hero: Hero): Hex[] =>
  heroPathsToday(story, world, hero).flatMap(({ hexes }) => hexes.at(-1) ?? []);

export function wayOf(
  story: StoryPack,
  world: WorldState,
  hero: Hero,
  hexes: readonly Hex[],
): { readonly way: WorldPicture["way"]; readonly days: number } {
  const days = daysOnWay(story, world, hero, hexes);
  return { way: { hexes, today: days.filter((day) => day === 0).length }, days: days.at(-1) ?? 0 };
}

/** Known ground that the calendar of the story changes, now or the next time. Null if it has none. */
export function coastOf(story: StoryPack, world: WorldState, viewer: FactionId): WorldPicture["coast"] {
  const def = cycleOf(story);
  if (!def) return null;
  const { level } = phaseOn(def, world.day);
  const known = new Set(world.explored[viewer] ?? []);
  let colour = story.look.theme.colours.muted;
  const hexes: Hex[] = [];
  for (const [key, field] of originalFields(story, world)) {
    const changed = changedField(def, field, level);
    if (changed === field || !known.has(key)) continue;
    colour = story.look.theme.terrain[changed.terrain]?.line ?? colour;
    hexes.push(field.hex);
  }
  return { colour, hexes };
}
